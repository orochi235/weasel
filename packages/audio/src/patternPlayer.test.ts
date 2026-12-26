import { describe, expect, it, vi } from 'vitest';
import { createPatternPlayer } from './patternPlayer';
import { engineHarness as harness } from './testing/engineHarness';

// 120 bpm in sixteenths: 125 ms a step.
describe('createPatternPlayer', () => {
  it('books each step through the scheduler, and loops', async () => {
    const { engine, run, starts } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120,
      length: 4,
      events: [{ step: 0, pitch: 'C4' }, { step: 2, pitch: 'E4' }],
    });
    player.start(0);
    await run(800);
    expect(starts()).toEqual([0, 250, 500, 750]);
    expect(player.isPlaying()).toBe(true);
  });

  it('refuses a start time that is not finite and stays stopped, so it can still start', async () => {
    const { engine, run, starts } = await harness();
    const player = createPatternPlayer(engine, { tempo: 120, length: 4, events: [{ step: 0, pitch: 'C4' }] });
    expect(() => player.start(Number.NaN)).toThrow(RangeError);
    expect(player.isPlaying()).toBe(false);
    player.start(0);
    await run(100);
    expect(starts()).toEqual([0]);
  });

  it('refuses a detune that is not finite, keeping the one it had', async () => {
    const { engine, run, starts } = await harness();
    expect(() => createPatternPlayer(engine, { tempo: 120, length: 4, detune: Infinity })).toThrow(RangeError);
    const player = createPatternPlayer(engine, { tempo: 120, length: 4, events: [{ step: 0, pitch: 'C4' }] });
    expect(() => player.setDetune(Number.NaN)).toThrow(RangeError);
    player.start(0);
    await run(100);
    expect(starts()).toEqual([0]);
  });

  it('refuses an event whose step is not finite, keeping the events it had', async () => {
    const { engine, run, starts } = await harness();
    const player = createPatternPlayer(engine, { tempo: 120, length: 4, events: [{ step: 0, pitch: 'C4' }] });
    expect(() => player.setEvents([{ step: Number.NaN, pitch: 'C4' }])).toThrow(RangeError);
    player.start(0);
    await run(100);
    expect(starts()).toEqual([0]);
  });

  it('books events and a tempo set in beforeStep on that same step', async () => {
    const { engine, run, starts } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 2, events: [{ step: 0, pitch: 'C4' }],
      beforeStep(step) {
        if (step !== 1) return;
        player.setTempo(60);
        player.setEvents([{ step: 1, pitch: 'E4' }], 2);
      },
    });
    player.start(0);
    await run(700);
    // E4 on the step that set it, then 250 ms steps: step 0, empty now, at 375, and step 1 at 625.
    expect(starts()).toEqual([0, 125, 625]);
  });

  it('gates a note for its length in steps', async () => {
    const { ctx, engine, run } = await harness();
    createPatternPlayer(engine, {
      tempo: 120,
      events: [{ step: 0, length: 2, pitch: 220, envelope: { release: 10 } }],
    }).start(0);
    await run(25);
    expect(ctx._oscillators[0].stopped[0]).toBeCloseTo(0.26, 9);
  });

  it('plays a buffer hit as well as a note', async () => {
    const { ctx, engine, run } = await harness();
    const kick = await engine.load('/kick.wav');
    createPatternPlayer(engine, {
      tempo: 120, length: 4, loop: false,
      events: [{ step: 1, sound: kick, gain: 0.5 }],
    }).start(0);
    await run(600);
    expect(ctx._sources.map((s) => s.started[0])).toEqual([0.125]);
  });

  it('books on past an onStep that throws, as it reports itself playing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { engine, run } = await harness();
    const seen: number[] = [];
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 16,
      onStep: (step) => {
        seen.push(step);
        if (step === 1) throw new Error('consumer bug');
      },
    });
    player.start(0);
    await run(400);
    expect(player.isPlaying()).toBe(true);
    expect(seen).toEqual([0, 1, 2, 3, 4]);
    error.mockRestore();
  });

  it('plays the rest of a step, and books on, past an event that throws at its play call', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { engine, run, starts } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 4,
      events: [{ step: 0, pitch: 'H4' }, { step: 0, pitch: 'C4' }, { step: 2, pitch: 'E4' }],
    });
    player.start(0);
    await run(800);
    expect(player.isPlaying()).toBe(true);
    expect(starts()).toEqual([0, 250, 500, 750]);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('lands a tempo change on the next step', async () => {
    const { engine, run } = await harness();
    const seen: number[] = [];
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 16, onStep: (_step, when) => seen.push(when),
    });
    player.start(0);
    await run(0);
    expect(seen).toEqual([0]);
    player.setTempo(60);
    await run(600);
    // Step 0 was gated at 125 ms, so step 1 starts where it ends; steps from there take 250 ms.
    expect(seen).toEqual([0, 125, 375, 625]);
    expect(player.tempo()).toBe(60);
  });

  it('keeps one step sequence when a tempo is set from a booking that fires beside its next step', async () => {
    const { engine, run } = await harness();
    const seen: number[] = [];
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 16, onStep: (_step, when) => seen.push(when),
    });
    player.start(0);
    engine.schedule(125, () => player.setTempo(60));
    await run(900);
    expect(seen).toEqual([0, 125, 375, 625, 875]);
  });

  it('starts a tempo set from inside onStep with the step after, on one sequence', async () => {
    const { engine, run } = await harness();
    const seen: number[] = [];
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 16,
      onStep: (step, when) => {
        seen.push(when);
        if (step === 1) player.setTempo(60);
      },
    });
    player.start(0);
    await run(700);
    expect(seen).toEqual([0, 125, 250, 500, 750]);
  });

  it('books nothing further when stopped from inside onStep', async () => {
    const { engine, run } = await harness();
    const seen: number[] = [];
    let stopped = false;
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 16,
      onStep: (step, when) => {
        seen.push(when);
        if (step === 1 && !stopped) {
          stopped = true;
          player.stop();
        }
      },
    });
    player.start(0);
    await run(100);
    player.start(1000);
    await run(900);
    expect(seen).toEqual([0, 125, 1000]);
  });

  it('reports the step within the pattern, wrapping at its length', async () => {
    const { engine, run } = await harness();
    const steps: number[] = [];
    createPatternPlayer(engine, { tempo: 120, length: 3, onStep: (s) => steps.push(s) }).start(0);
    await run(500);
    expect(steps).toEqual([0, 1, 2, 0, 1]);
  });

  it('defaults its length to the events rounded up to a whole beat', async () => {
    const { engine, run } = await harness();
    const steps: number[] = [];
    createPatternPlayer(engine, {
      tempo: 120, events: [{ step: 5, pitch: 220 }], onStep: (s) => steps.push(s),
    }).start(0);
    await run(900);
    expect(steps).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0]);
  });

  it('ends after one pass when it does not loop', async () => {
    const { engine, run, starts } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 2, loop: false, events: [{ step: 0, pitch: 220 }],
    });
    player.start(0);
    await run(1000);
    expect(starts()).toEqual([0]);
    expect(player.isPlaying()).toBe(false);
  });

  it('counts a pass that does not loop as playing until the clock reaches its end, though booked a lookahead early', async () => {
    const { engine, run, starts } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 1, loop: false, events: [{ step: 0, pitch: 220 }],
    });
    player.start(0);
    // The booking for the boundary at 125 ms fires by 25 ms, inside the lookahead.
    await run(50);
    expect(player.isPlaying()).toBe(true);
    player.start();
    await run(74);
    expect(starts()).toEqual([0]);
    expect(player.isPlaying()).toBe(true);
    await run(1);
    expect(player.isPlaying()).toBe(false);
    player.start();
    await run(25);
    expect(starts()).toEqual([0, 125]);
  });

  it('starts again at once after a stop inside the end of a pass that does not loop', async () => {
    const { engine, run, starts } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 1, loop: false, events: [{ step: 0, pitch: 220 }],
    });
    player.start(0);
    await run(50);
    player.stop();
    expect(player.isPlaying()).toBe(false);
    player.start();
    await run(25);
    expect(starts()).toEqual([0, 50]);
  });

  it('ends a pass that does not loop at once when a stall leaves its boundary behind', async () => {
    const { ctx, engine, run, timers, flush } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 2, loop: false, events: [{ step: 0, pitch: 220 }],
    });
    player.start(0);
    await run(0);
    ctx._advance(600);
    timers.fire();
    await flush();
    expect(player.isPlaying()).toBe(false);
  });

  it('stops booking on stop, and releases what is still sounding', async () => {
    const { ctx, engine, run, starts } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 4,
      events: [{ step: 0, length: 4, pitch: 220, envelope: { release: 20 } }],
    });
    player.start(0);
    await run(100);
    player.stop();
    expect(player.isPlaying()).toBe(false);
    expect(ctx._oscillators[0].stopped.at(-1)).toBeCloseTo(0.12, 9);
    await run(1000);
    expect(starts()).toEqual([0]);
  });

  it('releases what is still sounding on stop after a pass that does not loop has ended', async () => {
    const { ctx, engine, run } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 1, loop: false,
      events: [{ step: 0, length: 16, pitch: 220, envelope: { release: 20 } }],
    });
    player.start(0);
    await run(300);
    expect(player.isPlaying()).toBe(false);
    player.stop();
    expect(ctx._oscillators[0].stopped.at(-1)).toBeCloseTo(0.32, 9);
  });

  it('swaps its events from the next step', async () => {
    const { engine, run, ctx } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 2, events: [{ step: 0, pitch: 220 }, { step: 1, pitch: 220 }],
    });
    player.start(0);
    await run(0);
    player.setEvents([{ step: 1, pitch: 330 }]);
    await run(200);
    const pitches = ctx._oscillators.map((o) => o.frequency.holds[0].value);
    expect(pitches).toEqual([220, 330]);
  });

  it('plays an event mutated after setEvents at the step it had when set, until it is set again', async () => {
    const { engine, run, starts } = await harness();
    const player = createPatternPlayer(engine, { tempo: 120, length: 4, loop: false });
    const note = { step: 0, pitch: 220 };
    player.setEvents([note], 4);
    player.start(0);
    // Edited ahead of a setEvents that never comes: the booked copy keeps step 0.
    note.step = 2;
    await run(600);
    expect(starts()).toEqual([0]);
  });

  it('copies the events it is created with', async () => {
    const { engine, run, starts } = await harness();
    const note = { step: 1, pitch: 220 };
    const player = createPatternPlayer(engine, { tempo: 120, events: [note] });
    note.step = 7;
    player.start(0);
    await run(300);
    // Still on step 1 (125 ms), and the default length came from the copy too.
    expect(starts()).toEqual([125]);
  });

  it('skips steps it slept through, in phase, rather than playing them in a burst', async () => {
    const { ctx, engine, run, starts } = await harness();
    createPatternPlayer(engine, {
      tempo: 120, length: 16, events: Array.from({ length: 16 }, (_, step) => ({ step, pitch: 220 })),
    }).start(0);
    await run(0);
    // A stalled timer: the clock runs on with no pass.
    ctx._advance(1000);
    await run(25);
    expect(starts()).toEqual([0, 1125]);
  });

  it('plays an event on a fractional step that far into the step', async () => {
    const { engine, run, starts } = await harness();
    createPatternPlayer(engine, {
      tempo: 120, length: 4, loop: false,
      events: [{ step: 0, pitch: 220 }, { step: 1.2, pitch: 220 }, { step: 2.5, pitch: 220 }],
    }).start(0);
    await run(600);
    expect(starts()).toEqual([0, 150, 313]);
  });

  it('counts a fractional last step toward the default length by the step it sits in', async () => {
    const { engine, run } = await harness();
    const steps: number[] = [];
    createPatternPlayer(engine, {
      tempo: 120, events: [{ step: 3.9, pitch: 220 }], onStep: (s) => steps.push(s),
    }).start(0);
    await run(500);
    expect(steps).toEqual([0, 1, 2, 3, 0]);
  });

  it('adds its detune to each event, a function of the event step', async () => {
    const { ctx, engine, run } = await harness();
    const kick = await engine.load('/kick.wav');
    createPatternPlayer(engine, {
      tempo: 120, length: 4, loop: false,
      detune: (step) => step * 10,
      events: [
        { step: 0, pitch: 220, detune: 5 },
        { step: 1.5, pitch: 220 },
        { step: 2, sound: kick, detune: -3 },
        { step: 3, noise: 'white' },
      ],
    }).start(0);
    await run(600);
    expect(ctx._oscillators.map((o) => o.detune.value)).toEqual([5, 15]);
    expect(ctx._sources.map((s) => s.detune.value)).toEqual([17, 30]);
  });

  it('books nothing more of a step once its detune function stops the player, and reports no step', async () => {
    const { ctx, engine, run } = await harness();
    const onStep = vi.fn();
    let player: ReturnType<typeof createPatternPlayer> | null = null;
    player = createPatternPlayer(engine, {
      tempo: 120, length: 4, onStep,
      detune: (step) => { if (step >= 1) player!.stop(); return 0; },
      events: [{ step: 0, pitch: 220 }, { step: 1, pitch: 220 }, { step: 1.5, pitch: 220 }],
    });
    player.start(0);
    await run(400);
    expect(ctx._oscillators).toHaveLength(1);
    expect(onStep.mock.calls.map((c) => c[0])).toEqual([0]);
    expect(player.isPlaying()).toBe(false);
  });

  it('keeps an old step out of a run its detune function stopped and started', async () => {
    const { ctx, engine, run } = await harness();
    let player: ReturnType<typeof createPatternPlayer> | null = null;
    let restarted = false;
    player = createPatternPlayer(engine, {
      tempo: 120, length: 4,
      detune: (step) => {
        if (step === 1 && !restarted) { restarted = true; player!.stop(); player!.start(1000); }
        return 0;
      },
      events: [{ step: 1, pitch: 220 }, { step: 1.5, pitch: 220 }],
    });
    player.start(0);
    await run(300);
    expect(ctx._oscillators).toHaveLength(0);
    await run(1000);
    // The new run's step 1, at 1125 ms, books both of its events once.
    expect(ctx._oscillators.map((o) => Math.round(o.started[0] * 1000))).toEqual([1125, 1188]);
  });

  it('gates and spaces a step by the tempo it had when booked, whatever its detune function sets', async () => {
    const { engine, run, starts } = await harness();
    let player: ReturnType<typeof createPatternPlayer> | null = null;
    player = createPatternPlayer(engine, {
      tempo: 120, length: 4,
      detune: (step) => { if (step === 0) player!.setTempo(60); return 0; },
      events: [{ step: 0, pitch: 220 }, { step: 1, pitch: 220 }],
    });
    player.start(0);
    await run(500);
    // Step 0 at 120 bpm puts step 1 125 ms later; the new tempo starts from there.
    expect(starts()).toEqual([0, 125]);
  });

  it('takes a constant detune, and a new one from the next step', async () => {
    const { ctx, engine, run } = await harness();
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 2, detune: 7,
      events: [{ step: 0, pitch: 220 }, { step: 1, pitch: 220 }],
    });
    player.start(0);
    await run(0);
    player.setDetune(-7);
    await run(125);
    expect(ctx._oscillators.map((o) => o.detune.value)).toEqual([7, -7]);
  });

  it('rejects a tempo that is not positive', async () => {
    const { engine } = await harness();
    expect(() => createPatternPlayer(engine, { tempo: 0 })).toThrow(RangeError);
    const player = createPatternPlayer(engine, { tempo: 90 });
    expect(() => player.setTempo(-1)).toThrow(RangeError);
  });

  it('rejects a length that is not a whole number of steps, or steps per beat', async () => {
    const { engine } = await harness();
    for (const length of [0, -4, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => createPatternPlayer(engine, { tempo: 120, length })).toThrow(RangeError);
    }
    for (const stepsPerBeat of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => createPatternPlayer(engine, { tempo: 120, stepsPerBeat })).toThrow(RangeError);
    }
    const player = createPatternPlayer(engine, { tempo: 120 });
    expect(() => player.setEvents([], 0)).toThrow(RangeError);
  });

  it('does nothing on a second start', async () => {
    const { engine, run } = await harness();
    const onStep = vi.fn();
    const player = createPatternPlayer(engine, { tempo: 120, length: 4, onStep });
    player.start(0);
    player.start(0);
    await run(0);
    expect(onStep).toHaveBeenCalledTimes(1);
  });

  it('restarted from onStep, plays once from its new start', async () => {
    const { engine, run, starts } = await harness();
    let restarted = false;
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 4,
      events: [{ step: 0, pitch: 'C4' }],
      onStep: (step, when) => {
        if (step !== 1 || restarted) return;
        restarted = true;
        player.stop();
        player.start(when + 1000);
      },
    });
    player.start(0);
    await run(1600);
    // Step 0 at 0, then the restart's own step 0s, a pass apart.
    expect(starts()).toEqual([0, 1125, 1625]);
  });
});

describe('createPatternPlayer on a disposed engine', () => {
  it('is not playing once the engine it runs on is disposed', async () => {
    const { engine, run } = await harness();
    const player = createPatternPlayer(engine, { tempo: 120, length: 4, events: [{ step: 0, pitch: 'C4' }] });
    player.start(0);
    await run(200);
    engine.dispose();
    expect(player.isPlaying()).toBe(false);
  });

  it('does not start on an engine already disposed', async () => {
    const { engine } = await harness();
    engine.dispose();
    const player = createPatternPlayer(engine, { tempo: 120, length: 4, events: [{ step: 0, pitch: 'C4' }] });
    player.start(0);
    expect(player.isPlaying()).toBe(false);
  });
});

describe('createPatternPlayer, the engine silenced from its own callbacks', () => {
  const kills = {
    dispose: (h: Awaited<ReturnType<typeof harness>>) => h.engine.dispose(),
    close: (h: Awaited<ReturnType<typeof harness>>) => { void h.ctx.close(); },
  };
  for (const [how, kill] of Object.entries(kills)) {
    for (const where of ['beforeStep', 'detune', 'onStep'] as const) {
      it(`books, reports and schedules nothing more once ${where} calls ${how}`, async () => {
        const h = await harness();
        const playNote = vi.spyOn(h.engine, 'playNote');
        const schedule = vi.spyOn(h.engine, 'schedule');
        const steps: number[] = [];
        const at1 = (count: number) => { if (count === 1) kill(h); };
        const player = createPatternPlayer(h.engine, {
          tempo: 120, length: 4,
          events: [{ step: 0, pitch: 220 }, { step: 0, pitch: 330 }, { step: 1, pitch: 220 }, { step: 1, pitch: 330 }],
          beforeStep: where === 'beforeStep' ? (_s, _w, count) => at1(count) : undefined,
          detune: where === 'detune' ? (step) => { at1(step); return 0; } : 0,
          onStep: (step, _w, count) => { steps.push(step); if (where === 'onStep') at1(count); },
        });
        player.start(0);
        await h.run(400);
        // Step 1's own onStep ran only where it is what silenced the engine; no step 2 was booked.
        expect(playNote).toHaveBeenCalledTimes(where === 'onStep' ? 4 : 2);
        expect(steps).toEqual(where === 'onStep' ? [0, 1] : [0]);
        expect(schedule).toHaveBeenCalledTimes(2);
        expect(player.isPlaying()).toBe(false);
      });
    }
  }
});

describe('createPatternPlayer, a length set in beforeStep', () => {
  it('names and plays this step by the new length', async () => {
    const { engine, run, starts } = await harness();
    const steps: number[] = [];
    let swapped = false;
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 16, events: [{ step: 0, pitch: 'C4' }],
      beforeStep(_step, _when, count) {
        if (count !== 12 || swapped) return;
        swapped = true;
        player.setEvents([{ step: 4, pitch: 'E4' }, { step: 12, pitch: 'G4' }], 8);
      },
      onStep: (step) => steps.push(step),
    });
    player.start(0);
    await run(1525);
    expect(steps.slice(12)).toEqual([4]);
    expect(starts()).toEqual([0, 1500]);
  });

  it('ends a pattern that does not loop when the new length is already past', async () => {
    const { engine, run } = await harness();
    const steps: number[] = [];
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 16, loop: false,
      beforeStep(_step, _when, count) { if (count === 12) player.setEvents([], 8); },
      onStep: (step) => steps.push(step),
    });
    player.start(0);
    await run(2000);
    expect(steps).toHaveLength(12);
    expect(player.isPlaying()).toBe(false);
  });
});

describe('createPatternPlayer, a step fired late', () => {
  it('plays the latest overdue event at once, books those ahead, and skips earlier ones', async () => {
    const { ctx, engine, run, timers, flush, starts } = await harness();
    createPatternPlayer(engine, {
      tempo: 120, length: 4, loop: false,
      // Unsorted on purpose: the player compares times, not list order.
      events: [{ step: 1.9, pitch: 220 }, { step: 1, pitch: 220 }, { step: 1.5, pitch: 220 }, { step: 1.25, pitch: 220 }],
    }).start(0);
    await run(0);
    // Step 1 is due at 125 and fires half a step late, at 190: 1 (125) and 1.25 (156) are behind 1.5 (187.5).
    ctx._advance(190);
    timers.fire();
    await flush();
    await run(100);
    expect(starts()).toEqual([190, 238]);
  });

  it('keeps a chord whole when it is the latest overdue time', async () => {
    const { ctx, engine, run, timers, flush, starts } = await harness();
    createPatternPlayer(engine, {
      tempo: 120, length: 4, loop: false,
      events: [{ step: 1, pitch: 220 }, { step: 1, pitch: 277 }, { step: 1, pitch: 330 }],
    }).start(0);
    await run(0);
    ctx._advance(175);
    timers.fire();
    await flush();
    expect(starts()).toEqual([175, 175, 175]);
  });

  it('captures a step a stall skipped to no earlier than the lookahead before it', async () => {
    const { ctx, engine, run, timers, flush } = await harness();
    const counts: number[] = [];
    const player = createPatternPlayer(engine, {
      tempo: 120, length: 8, events: [{ step: 4, pitch: 220 }],
      onStep: (_s, when, count) => counts.push(count, when),
    });
    player.start(0);
    await run(0);
    // Step 1, due at 125, fires at 376: the player resumes on step 4 at 500, still 124 ms away.
    ctx._advance(376);
    timers.fire();
    await flush();
    expect(counts).toEqual([0, 0]);
    // An edit made before the lookahead reaches 500 lands on that step.
    player.setEvents([{ step: 4, pitch: 330 }], 8);
    await run(100);
    expect(counts).toEqual([0, 0, 4, 500]);
    expect(ctx._oscillators.map((o) => o.frequency.holds[0].value)).toEqual([330]);
  });
});

describe('createPatternPlayer on a closed context', () => {
  it('is not playing once its context closes mid-pattern', async () => {
    const { ctx, engine, run } = await harness();
    const player = createPatternPlayer(engine, { tempo: 120, length: 4, events: [{ step: 0, pitch: 'C4' }] });
    player.start(0);
    await run(200);
    await ctx.close();
    expect(player.isPlaying()).toBe(false);
  });

  it('does not start on a closed context', async () => {
    const { ctx, engine } = await harness();
    await ctx.close();
    const player = createPatternPlayer(engine, { tempo: 120, length: 4, events: [{ step: 0, pitch: 'C4' }] });
    player.start(0);
    expect(player.isPlaying()).toBe(false);
  });

  it('still counts as playing on a suspended context', async () => {
    const { ctx, engine, run } = await harness();
    const player = createPatternPlayer(engine, { tempo: 120, length: 4, events: [{ step: 0, pitch: 'C4' }] });
    player.start(0);
    await run(100);
    await ctx.suspend();
    expect(player.isPlaying()).toBe(true);
  });
});

describe('createPatternPlayer, an event carrying another kind\'s field as undefined', () => {
  it('plays a note given an explicit noise: undefined as a note', async () => {
    const { engine, run, starts } = await harness();
    createPatternPlayer(engine, {
      tempo: 120, length: 4, loop: false, events: [{ step: 0, pitch: 220, noise: undefined, sound: undefined }],
    }).start(0);
    await run(100);
    expect(starts()).toEqual([0]);
  });
});
