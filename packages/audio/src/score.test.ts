import { describe, expect, it } from 'vitest';
import { midiToFrequency } from './pitch';
import { createScore, type ScoreState } from './score';
import { scoreBar } from './scoreBar';
import { resolveScoreMood, SCORE_CUES, type ScoreMood } from './scoreMood';
import { engineHarness } from './testing/engineHarness';

const home = (name: string): ScoreMood => SCORE_CUES.find((c) => c.name === name)!.mood;
const unique = (xs: number[]) => [...new Set(xs)];

// Dread is 60 bpm, a 4000 ms bar. Urgency is 140 bpm: a bar is 12000/7 ms.
const URGENT_BAR = 12000 / 7;

describe('createScore', () => {
  it('plays its mood through the engine, a bar at a time', async () => {
    const { ctx, engine, run, starts } = await engineHarness();
    createScore(engine, { mood: home('dread') }).start(0);
    await run(100);
    expect(starts()).toEqual([0, 0, 0]);
    expect(ctx._oscillators.map((o) => o.frequency.holds[0].value))
      .toEqual([36, 37, 42].map(midiToFrequency));
    await run(4000);
    expect(starts()).toEqual([0, 0, 0, 4000, 4000, 4000]);
  });

  it('says which cue it is applying, and with what', async () => {
    const { engine } = await engineHarness();
    const score = createScore(engine, { mood: home('wonder') });
    const state = score.state();
    expect(state.cue.name).toBe('wonder');
    expect(state.cue.weights.wonder).toBe(1);
    expect(state.params.mode).toBe('lydian');
    expect([state.bar, state.cueBar]).toEqual([0, 0]);
  });

  it('reports each bar as it is booked, with the time it starts', async () => {
    const { engine, run } = await engineHarness();
    const bars: [number, number][] = [];
    createScore(engine, {
      mood: home('urgency'),
      onBar: (state, when) => bars.push([state.bar, Math.round(when)]),
    }).start(0);
    await run(2 * URGENT_BAR);
    expect(bars).toEqual([[0, 0], [1, 1714], [2, 3429]]);
  });

  it('takes a new mood at the next bar line, tempo and all', async () => {
    const { engine, run, starts } = await engineHarness();
    const seen: ScoreState[] = [];
    const score = createScore(engine, { mood: home('urgency'), onBar: (state) => seen.push(state) });
    score.start(0);
    await run(500);
    score.setMood(home('dread'));
    expect(score.mood()).toEqual(home('dread'));
    expect(score.state().cue.name).toBe('urgency');
    await run(URGENT_BAR + 4000 - 500);

    const times = unique(starts());
    const inFirstBar = times.filter((t) => t < 1714);
    expect(inFirstBar).toHaveLength(16);
    expect(times.filter((t) => t >= 1714)).toEqual([1714, 5714]);
    expect(seen.map((s) => s.cue.name)).toEqual(['urgency', 'dread', 'dread']);
    expect(score.state().params.tempo).toBe(60);
  });

  it("plays a bar's own events from the first step booked in it, when a stall skipped the bar line", async () => {
    const { ctx, engine, run, starts } = await engineHarness();
    const score = createScore(engine, { mood: home('urgency') });
    score.start(0);
    await run(1475);
    const before = starts().length;
    score.setMood(home('dread'));
    // Past bar 0's last step unbooked: the next pass lands on bar 1's fifth step, after dread's chord began.
    ctx._advance(600);
    await run(1000);
    expect(score.state().cue.name).toBe('dread');
    // Dread's chord, held across the bar, sounds from the step the bar resumed on; urgency's bar 0 plays nothing more.
    const resumed = Math.round(URGENT_BAR + 4 * (URGENT_BAR / 16));
    expect(starts().slice(before)).toEqual([resumed, resumed, resumed]);
    expect(ctx._oscillators.slice(before).map((o) => o.frequency.holds[0].value))
      .toEqual([36, 37, 42].map(midiToFrequency));
  });

  it('sounds the notes held over the step a late start resumes bar 0 on', async () => {
    const { ctx, engine, run, starts } = await engineHarness();
    const bars: [number, number][] = [];
    // Wonder holds its chord all bar; a start 500 ms in the past resumes past step 0.
    const score = createScore(engine, { mood: home('wonder'), onBar: (state, when) => bars.push([state.bar, Math.round(when)]) });
    ctx._advance(1000);
    score.start(500);
    await run(100);
    expect(bars).toHaveLength(1);
    const [bar, at] = bars[0];
    expect(bar).toBe(0);
    expect(at).toBeGreaterThan(500);
    const chord = scoreBar(resolveScoreMood(home('wonder')), 0).map((e) => midiToFrequency((e.pitch as { midi: number }).midi));
    expect(starts()).toEqual(chord.map(() => at));
    expect(ctx._oscillators.map((o) => o.frequency.holds[0].value)).toEqual(chord);
  });

  it('leaves out a bar\'s notes that ended before the step it resumed on, and books the rest whole', async () => {
    const { ctx, engine, run } = await engineHarness();
    // Investigation is 100 bpm, 150 ms steps: eighth-note ostinato, a bass on steps 0 and 8.
    const p = resolveScoreMood(home('investigation'));
    const step = 60_000 / p.tempo / 4;
    const score = createScore(engine, { mood: home('investigation') });
    // 700 ms late: the first step booked is step 5, at 750 ms.
    ctx._advance(700);
    score.start(0);
    await run(16 * step - 700 + 10);
    const bar = scoreBar(p, 0, {}, 0);
    // Resumed on step 5: the note begun on step 4 still sounds; those on steps 0 and 2 have ended.
    const expected = bar
      .flatMap((e) => (e.step >= 5 ? [e.step] : e.step + (e.length ?? 1) > 5 ? [5] : []))
      .map((s) => Math.round(s * step)).sort((a, b) => a - b);
    const got = ctx._oscillators.map((o) => Math.round(o.started[0] * 1000)).filter((t) => t < 16 * step).sort((a, b) => a - b);
    expect(got).toEqual(expected);
  });

  it('names the bar it is in when a stall skips the whole of bar 0', async () => {
    const { ctx, engine, run } = await engineHarness();
    const bars: [number, number][] = [];
    const score = createScore(engine, {
      mood: home('dread'),
      onBar: (state, when) => bars.push([state.bar, Math.round(when)]),
    });
    score.start(0);
    ctx._advance(4500);
    await run(100);
    expect(bars[0][0]).toBe(Math.floor(bars[0][1] / 4000));
    expect(bars[0][0]).toBeGreaterThan(0);
    expect(score.state().bar).toBe(bars[0][0]);
  });

  it('starts a new cue from its first layer, and keeps building one it stays in', async () => {
    const { engine, run } = await engineHarness();
    const seen: [string, number][] = [];
    const score = createScore(engine, {
      mood: home('urgency'),
      onBar: (state) => seen.push([state.cue.name, state.cueBar]),
    });
    score.start(0);
    await run(URGENT_BAR + 100);
    score.setMood({ ...home('urgency'), tension: 0.75 });
    await run(URGENT_BAR);
    score.setMood(home('investigation'));
    await run(URGENT_BAR);
    expect(seen).toEqual([['urgency', 0], ['urgency', 1], ['urgency', 2], ['investigation', 0]]);
  });

  it('carries its chord progression on across a cue change', async () => {
    const { ctx, engine, run } = await engineHarness();
    const score = createScore(engine, { mood: home('dread') });
    score.start(0);
    await run(4100);
    score.setMood(home('urgency'));
    await run(4100);
    expect(score.state()).toMatchObject({ bar: 2, cueBar: 0 });
    const played = ctx._oscillators.filter((o) => o.started[0] === 8).map((o) => o.frequency.holds[0].value);
    const written = scoreBar(resolveScoreMood(home('urgency')), 2, {}, 0)
      .filter((e) => e.step === 0).map((e) => midiToFrequency((e.pitch as { midi: number }).midi));
    expect(played.sort()).toEqual(written.sort());
    expect(written).not.toEqual(scoreBar(resolveScoreMood(home('urgency')), 0).filter((e) => e.step === 0)
      .map((e) => midiToFrequency((e.pitch as { midi: number }).midi)));
  });

  it('releases what is sounding on stop, and starts over from bar 0', async () => {
    const { ctx, engine, run, starts } = await engineHarness();
    const bars: number[] = [];
    const score = createScore(engine, { mood: home('dread'), onBar: (state) => bars.push(state.bar) });
    score.start(0);
    await run(4100);
    score.stop();
    expect(score.isPlaying()).toBe(false);
    for (const o of ctx._oscillators) expect(o.stopped.length).toBeGreaterThan(0);
    await run(5000);
    expect(starts()).toHaveLength(6);
    score.start();
    await run(100);
    expect(bars).toEqual([0, 1, 0]);
  });

  it('passes its routing on to every note', async () => {
    const { ctx, engine, run } = await engineHarness();
    createScore(engine, { mood: home('dread'), tonic: 2 }).start(0);
    await run(100);
    expect(ctx._oscillators.map((o) => o.frequency.holds[0].value))
      .toEqual([38, 39, 44].map(midiToFrequency));
  });

  it('hands out copies, so editing a reported state changes neither the score nor the next bar', async () => {
    const vandalize = (state: ScoreState): void => {
      state.bar += 100;
      state.cueBar += 100;
      state.mood.urgency = 1;
      state.mood.tension = 0;
      state.cue.name = 'wonder';
      state.cue.weights.dread = 0;
      state.params.tempo = 999;
      state.params.layers = 0;
    };
    const play = async (edit: boolean) => {
      const h = await engineHarness();
      const bars: ScoreState[] = [];
      const score = createScore(h.engine, {
        mood: home('investigation'),
        onBar: (state) => { bars.push(structuredClone(state)); if (edit) vandalize(state); },
      });
      score.start(0);
      if (edit) vandalize(score.state());
      await h.run(9000);
      if (edit) vandalize(score.state());
      return { bars, mood: score.mood(), state: score.state(), starts: h.starts() };
    };
    const [clean, edited] = [await play(false), await play(true)];
    expect(edited.mood).toEqual(home('investigation'));
    expect(edited.bars).toEqual(clean.bars);
    expect(edited.state).toEqual(clean.state);
    expect(edited.starts).toEqual(clean.starts);
    expect(clean.bars.length).toBeGreaterThan(2);
  });

  it('refuses a mood with a NaN axis, keeping the mood it had', async () => {
    const { engine } = await engineHarness();
    const bad = { valence: Number.NaN, tension: 0.5, urgency: 0.5 };
    expect(() => createScore(engine, { mood: bad })).toThrow(RangeError);
    const score = createScore(engine, { mood: home('wonder') });
    expect(() => score.setMood(bad)).toThrow(RangeError);
    expect(score.mood()).toEqual(home('wonder'));
    expect(() => score.setMood({ valence: Number.POSITIVE_INFINITY, tension: 0, urgency: 0 })).not.toThrow();
  });
});

describe('createScore on a disposed engine', () => {
  it('is not playing once the engine is disposed', async () => {
    const { engine, run } = await engineHarness();
    const score = createScore(engine, { mood: home('dread') });
    score.start(0);
    await run(100);
    engine.dispose();
    expect(score.isPlaying()).toBe(false);
  });
});

describe('createScore, a stall inside a bar already reported', () => {
  // Investigation is 100 bpm, 150 ms steps: an eighth-note ostinato two steps long, a bass on steps 0 and 8.
  const STEP = 150;
  /** Let steps up to `bookedTo` book, then stall so the next step fires 200 ms late: two steps skipped, and the
   *  player resumes on the step after them. */
  const stall = async (h: Awaited<ReturnType<typeof engineHarness>>, bookedTo: number) => {
    await h.run(bookedTo * STEP - h.engine.now());
    h.ctx._advance((bookedTo + 1) * STEP + 200 - h.engine.now());
    h.timers.fire();
    await h.flush();
    // One more pass: the step resumed on sits at the lookahead's edge, which a rounded clock can fall short of.
    await h.run(25);
  };
  const startsAt = (h: Awaited<ReturnType<typeof engineHarness>>, ms: number) => h.starts().filter((t) => t === ms).length;

  it('sounds the note begun on a skipped step and still held, from the step resumed on', async () => {
    const h = await engineHarness();
    createScore(h.engine, { mood: home('investigation') }).start(0);
    // Steps 0..2 booked; step 3 fires late, the player resumes on step 5. The note of step 4 is held to step 6.
    await stall(h, 2);
    expect(startsAt(h, 5 * STEP)).toBe(1);
  });

  it('leaves a bass begun on a step already booked where it is, so it is not doubled', async () => {
    const h = await engineHarness();
    createScore(h.engine, { mood: home('investigation') }).start(0);
    // Bar 2 has built its bass. Steps 0..2 of bar 2 booked; the player resumes on step 5 of it.
    await stall(h, 32 + 2);
    // Only the ostinato note of step 4 moves to step 5; the bass of step 0 is still sounding.
    expect(startsAt(h, (32 + 5) * STEP)).toBe(1);
  });

  it('recovers each of two stalls in one bar, moving nothing booked before the second', async () => {
    const h = await engineHarness();
    createScore(h.engine, { mood: home('investigation') }).start(0);
    await stall(h, 2);
    expect(startsAt(h, 5 * STEP)).toBe(1);
    await stall(h, 6);
    // The note of step 8 moves to step 9; the one moved to step 5 before is not booked again.
    expect(startsAt(h, 9 * STEP)).toBe(1);
    expect(startsAt(h, 5 * STEP)).toBe(1);
  });
});

describe('createScore, which bar a mood reaches', () => {
  it('keeps bar 0 on the mood start found when the mood is set in the same task, and lands it on bar 1', async () => {
    const { engine, run } = await engineHarness();
    const seen: string[] = [];
    const score = createScore(engine, { mood: home('dread'), onBar: (state) => seen.push(state.cue.name) });
    score.start();
    score.setMood(home('urgency'));
    await run(4100);
    expect(seen).toEqual(['dread', 'urgency']);
  });

  it('lands a mood set inside the lookahead before a bar line, after that bar is booked, on the bar after', async () => {
    const { engine, run } = await engineHarness();
    const seen: string[] = [];
    const score = createScore(engine, { mood: home('dread'), onBar: (state) => seen.push(state.cue.name) });
    score.start(0);
    // Bar 1's line is at 4000; its first step is booked by the pass at 3900.
    await run(3960);
    expect(seen).toEqual(['dread', 'dread']);
    score.setMood(home('wonder'));
    await run(4100);
    expect(seen).toEqual(['dread', 'dread', 'wonder']);
  });

  it('gives the bar a stall resumes on the new mood when the stall skipped bar 0 whole', async () => {
    const { ctx, engine, run } = await engineHarness();
    const seen: string[] = [];
    const score = createScore(engine, { mood: home('dread'), onBar: (state) => seen.push(state.cue.name) });
    score.start();
    score.setMood(home('wonder'));
    ctx._advance(4500);
    await run(100);
    expect(seen).toEqual(['wonder']);
  });
});

describe('createScore, which bar a mood reaches, by when it was set', () => {
  it('keeps a bar whose line passed before the mood was set on its mood, though a stall left it unbooked', async () => {
    const { ctx, engine, run, timers, flush } = await engineHarness();
    const seen: [string, number][] = [];
    const score = createScore(engine, { mood: home('dread'), onBar: (state, when) => seen.push([state.cue.name, Math.round(when)]) });
    score.start(0);
    // Bar 1's line is at 4000; the pass that would book it (3900) stalls until 4050, less than a step late.
    await run(3850);
    ctx._advance(200);
    score.setMood(home('wonder'));
    timers.fire();
    await flush();
    expect(seen).toEqual([['dread', 0], ['dread', 4000]]);
    await run(4000);
    expect(seen).toEqual([['dread', 0], ['dread', 4000], ['wonder', 8000]]);
  });

  it('counts the cue on through bars a stall skipped whole, by the moods those bars had', async () => {
    const { ctx, engine, run, timers, flush } = await engineHarness();
    const seen: [string, number, number][] = [];
    const score = createScore(engine, { mood: home('dread'), onBar: (s) => seen.push([s.cue.name, s.bar, s.cueBar]) });
    score.start(0);
    await run(4100);
    // Bar 2's line (8000) is ahead: bar 2 takes urgency, though the stall skips it whole.
    score.setMood(home('urgency'));
    ctx._advance(8200);
    timers.fire();
    await flush();
    await run(200);
    expect(seen).toEqual([['dread', 0, 0], ['dread', 1, 1], ['urgency', 3, 1]]);
  });

  it('counts the cue from the mood bar 0 was given before its line, when a stall skips the opening bars', async () => {
    const { ctx, engine, run, timers, flush } = await engineHarness();
    const seen: ScoreState[] = [];
    const score = createScore(engine, { mood: home('dread'), onBar: (s) => seen.push(s) });
    score.start(1000);
    score.setMood(home('urgency'));
    await run(0);
    // Through urgency's bars 0 and 1, into bar 2.
    ctx._advance(1000 + 2 * URGENT_BAR + 50);
    timers.fire();
    await flush();
    await run(100);
    expect(seen[0]).toMatchObject({ bar: 2, cueBar: 2, cue: { name: 'urgency' } });
  });

  it('counts a stall before a later start at the tempo bar 0 takes from a mood set before its line', async () => {
    const { ctx, engine, run, timers, flush } = await engineHarness();
    const bars: [number, number][] = [];
    const score = createScore(engine, { mood: home('dread'), onBar: (s, when) => bars.push([s.bar, Math.round(when)]) });
    score.start(1000);
    score.setMood(home('urgency'));
    await run(0);
    // A second late: ten of urgency's 107 ms steps have passed, not four of dread's 250 ms ones.
    ctx._advance(2000);
    timers.fire();
    await flush();
    await run(100);
    expect(bars[0]).toEqual([0, Math.round(1000 + 10 * (URGENT_BAR / 16))]);
  });
});

describe('createScore, its state across a restart', () => {
  it('keeps reporting the last bar booked after a stop and a later start, until the new run books one', async () => {
    const { engine, run } = await engineHarness();
    const score = createScore(engine, { mood: home('dread') });
    score.start(0);
    await run(4100);
    score.stop();
    score.setMood(home('wonder'));
    score.start(engine.now() + 60_000);
    expect(score.state()).toMatchObject({ bar: 1, cue: { name: 'dread' } });
    await run(60_000);
    expect(score.state()).toMatchObject({ bar: 0, cue: { name: 'wonder' } });
  });

  it('reports bar 0 of the mood it was created with until any bar is booked', async () => {
    const { engine } = await engineHarness();
    const score = createScore(engine, { mood: home('dread') });
    score.setMood(home('wonder'));
    score.start(60_000);
    expect(score.state()).toMatchObject({ bar: 0, cueBar: 0, cue: { name: 'dread' } });
  });
});

describe('createScore, a start it refuses', () => {
  it('throws on a start time that is not finite, keeping the last bar booked', async () => {
    const { engine, run } = await engineHarness();
    const score = createScore(engine, { mood: home('urgency') });
    score.start(0);
    await run(2 * URGENT_BAR);
    score.stop();
    const before = score.state();
    expect(before.bar).toBeGreaterThan(0);
    expect(() => score.start(Number.NaN)).toThrow(RangeError);
    expect(score.state()).toEqual(before);
    expect(score.isPlaying()).toBe(false);
  });

  it('does nothing on a disposed engine, keeping the last bar booked', async () => {
    const { engine, run } = await engineHarness();
    const score = createScore(engine, { mood: home('urgency') });
    score.start(0);
    await run(2 * URGENT_BAR);
    score.stop();
    const before = score.state();
    engine.dispose();
    score.start(0);
    expect(score.state()).toEqual(before);
    expect(score.isPlaying()).toBe(false);
  });
});
