import { afterEach, describe, expect, it, vi } from 'vitest';
import { workletHarness, type CatchUp } from './testing/workletHarness';
import type { NoteOptions } from './types';

let restore: (() => void) | null = null;
afterEach(() => { restore?.(); restore = null; });

const ORDERS: CatchUp[] = ['messages first', 'pass first'];

async function harness(over: Parameters<typeof workletHarness>[0]) {
  const h = await workletHarness(over);
  restore = h.restore;
  return h;
}

const held = (over: Partial<NoteOptions>): NoteOptions => ({ pitch: 440, envelope: { attack: 0, release: 0 }, ...over });

describe('the voice limit on the audio clock, while the main thread is stalled', () => {
  for (const order of ORDERS) {
    it(`holds it as booked notes start, stealing the oldest; ${order}`, async () => {
      const { engine, stall, wake, processor } = await harness({ voiceLimit: 2 });
      const onDone = vi.fn();
      const onDrop = vi.fn();
      const notes = [150, 250, 350, 450].map((when) => engine.playNote(held({ when, onDone, onDrop })));
      stall(500);
      expect(processor().peak()).toBe(2);
      expect(processor().sounding()).toEqual([3, 4]);
      await wake(order);
      expect(engine.activeVoices()).toBe(2);
      expect(notes.map((n) => n.isPlaying())).toEqual([false, false, true, true]);
      expect(onDone).toHaveBeenCalledTimes(2);
      expect(onDrop).not.toHaveBeenCalled();
      stall(50);
      expect(processor().sounding()).toEqual([3, 4]);
    });

    it(`holds it as booked notes start, stealing the quietest; ${order}`, async () => {
      const { engine, stall, wake, processor } = await harness({ voiceLimit: 2, steal: 'quietest' });
      const gains = [0.9, 0.2, 0.5, 0.7];
      const notes = gains.map((gain, i) => engine.playNote(held({ when: 150 + 100 * i, gain })));
      stall(500);
      expect(processor().peak()).toBe(2);
      expect(processor().sounding()).toEqual([1, 4]);
      await wake(order);
      expect(engine.activeVoices()).toBe(2);
      expect(notes.map((n) => n.isPlaying())).toEqual([true, false, false, true]);
    });

    it(`drops, not ends, a voice cut on its first frame by one due with it; ${order}`, async () => {
      const { engine, stall, wake, processor } = await harness({ voiceLimit: 1 });
      const first = { onDone: vi.fn(), onDrop: vi.fn() };
      const second = { onDone: vi.fn(), onDrop: vi.fn() };
      engine.playNote(held({ when: 300, ...first }));
      const last = engine.playNote(held({ when: 300, ...second }));
      stall(400);
      expect(processor().sounding()).toEqual([2]);
      await wake(order);
      expect(first.onDone).not.toHaveBeenCalled();
      expect(first.onDrop).toHaveBeenCalledWith('stopped');
      expect(second.onDrop).not.toHaveBeenCalled();
      expect(last.isPlaying()).toBe(true);
      expect(engine.activeVoices()).toBe(1);
    });

    it(`ends, not drops, a zero-length note nobody cut; ${order}`, async () => {
      const { engine, stall, wake } = await harness({ voiceLimit: 1 });
      const onDone = vi.fn();
      const onDrop = vi.fn();
      engine.playNote(held({ when: 300, duration: 0, onDone, onDrop }));
      stall(400);
      await wake(order);
      expect(onDone).toHaveBeenCalledTimes(1);
      expect(onDrop).not.toHaveBeenCalled();
    });

    it(`steals no second voice for a note whose room a finished one had made; ${order}`, async () => {
      const { engine, stall, wake, run, processor } = await harness({ voiceLimit: 2 });
      const long = engine.playNote(held({}));
      await run(50);
      engine.playNote(held({ when: 200, duration: 50 }));
      const last = engine.playNote(held({ when: 300 }));
      stall(400);
      expect(processor().sounding()).toEqual([1, 3]);
      await wake(order);
      stall(50);
      expect(processor().sounding()).toEqual([1, 3]);
      expect([long.isPlaying(), last.isPlaying()]).toEqual([true, true]);
      expect(engine.activeVoices()).toBe(2);
    });
  }

  it('ranks a releasing voice first under quietest', async () => {
    const { engine, stall, run, processor } = await harness({ voiceLimit: 2, steal: 'quietest' });
    const loud = engine.playNote(held({ gain: 1, envelope: { release: 5000 } }));
    engine.playNote(held({ gain: 0.1 }));
    await run(50);
    loud.release();
    engine.playNote(held({ when: 200, gain: 0.5 }));
    stall(300);
    expect(processor().sounding()).toEqual([2, 3]);
  });

  it('aims a booked quietest steal at the voice a later setGain makes quieter', async () => {
    const { engine, stall, run, processor } = await harness({ voiceLimit: 2, steal: 'quietest' });
    const a = engine.playNote(held({ gain: 0.2 }));
    engine.playNote(held({ gain: 0.4 }));
    await run(50);
    engine.playNote(held({ when: 200 }));
    await run(75);
    a.setGain(0.9);
    stall(150);
    expect(processor().sounding()).toEqual([1, 3]);
  });

  it('aims a booked quietest steal at a louder voice that starts fading before its own end', async () => {
    const { engine, stall, run, processor } = await harness({ voiceLimit: 2, steal: 'quietest' });
    engine.playNote(held({ gain: 0.2 }));
    const b = engine.playNote(held({ gain: 0.9, duration: 400 }));
    await run(50);
    engine.playNote(held({ when: 200 }));
    await run(75);
    b.stop(2000);
    stall(150);
    expect(processor().sounding()).toEqual([1, 3]);
  });

  it('ranks an inverted voice by its level, not below silence, under quietest', async () => {
    const { engine, stall, run, processor } = await harness({ voiceLimit: 2, steal: 'quietest' });
    engine.playNote(held({ gain: -1 }));
    engine.playNote(held({ gain: 0.1 }));
    await run(50);
    engine.playNote(held({ when: 200, gain: 0.5 }));
    stall(300);
    expect(processor().sounding()).toEqual([1, 3]);
  });

  it('ranks a voice by the gain it was last set to', async () => {
    const { engine, stall, run, processor } = await harness({ voiceLimit: 2, steal: 'quietest' });
    const first = engine.playNote(held({ gain: 0.2 }));
    engine.playNote(held({ gain: 0.4 }));
    await run(50);
    first.setGain(0.9, 1000);
    engine.playNote(held({ when: 200, gain: 0.5 }));
    stall(300);
    expect(processor().sounding()).toEqual([1, 3]);
  });

  it('does nothing extra when the main thread ran in time', async () => {
    const { engine, run, node, processor } = await harness({ voiceLimit: 1 });
    for (let i = 0; i < 4; i += 1) engine.playNote(held({ when: 200 + 150 * i }));
    await run(900);
    expect(processor().peak()).toBe(1);
    expect(processor().sounding()).toEqual([4]);
    expect(node().posted.filter((m) => m.kind === 'cut')).toEqual([
      { kind: 'cut', id: 1, at: 0.35, by: 2 },
      { kind: 'cut', id: 2, at: 0.5, by: 3 },
      { kind: 'cut', id: 3, at: 0.65, by: 4 },
    ]);
  });

  it('posts the steal for an immediate note ahead of the note', async () => {
    const { engine, run, node } = await harness({ voiceLimit: 1 });
    engine.playNote(held({}));
    await run(50);
    engine.playNote(held({}));
    expect(node().posted.slice(1).map((m) => [m.kind, (m as { id: number }).id])).toEqual([['stop', 1], ['note', 2]]);
    expect(engine.activeVoices()).toBe(1);
  });

  it('steals nothing for a note that starts after a booked one has played out', async () => {
    const { engine, run, stall, wake, node, processor } = await harness({ voiceLimit: 2 });
    const a = engine.playNote(held({}));
    await run(25);
    engine.playNote(held({ when: 60, duration: 15 }));
    await run(25);
    const late = engine.playNote(held({ when: 120 }));
    stall(125);
    await wake();
    expect(node().posted.filter((m) => m.kind === 'cut')).toEqual([]);
    expect(processor().sounding()).toEqual([1, 3]);
    expect(a.isPlaying() && late.isPlaying()).toBe(true);
    expect(engine.activeVoices()).toBe(2);
  });

  it('keeps a voice whose steal arrived after its thief had started, with the end of its fade', async () => {
    const { engine, run, ctx, node } = await harness({ voiceLimit: 1 });
    const a = engine.playNote(held({}));
    await run(25);
    engine.playNote(held({ when: 100 }));
    await run(50);
    expect(node().posted.filter((m) => m.kind === 'cut')).toEqual([{ kind: 'cut', id: 1, at: 0.1, by: 2 }]);
    a.stop(500);
    ctx._advance(50);
    // The processor's answer: the thief had begun, and it made its own room.
    node().port.onmessage?.({ data: { kind: 'kept', id: 1, by: 2, at: 0.1 } });
    expect(a.isPlaying()).toBe(true);
    expect(engine.activeVoices()).toBe(2);
    ctx._advance(500);
    expect(engine.activeVoices()).toBe(1);
  });
});

describe('a worklet voice ended before its first sample', () => {
  it('reports `stopped` once, never `onDone`, when stopped in the task that played it', async () => {
    const { engine, run } = await harness({});
    const cb = { onDone: vi.fn(), onDrop: vi.fn() };
    engine.playNote(held(cb)).stop();
    await run(50);
    expect(cb.onDrop.mock.calls).toEqual([['stopped']]);
    expect(cb.onDone).not.toHaveBeenCalled();
  });

  it('reports `stopped` for one an immediate note on a one-voice bus steals before its first sample', async () => {
    const { engine, run } = await harness({ voiceLimit: 1 });
    const first = { onDone: vi.fn(), onDrop: vi.fn() };
    engine.playNote(held(first));
    engine.playNote(held({}));
    await run(50);
    expect(first.onDrop.mock.calls).toEqual([['stopped']]);
    expect(first.onDone).not.toHaveBeenCalled();
    expect(engine.activeVoices()).toBe(1);
  });
});

describe('a worklet voice cut within a sample of its start', () => {
  // At 48 kHz: 1000 ms is frame 48000; 1000.001 and 1000.005 both first sound on frame 48001.
  const pair = async (whens: [number, number]) => {
    const { engine, stall, wake, processor } = await harness({ voiceLimit: 1 });
    const first = { onDone: vi.fn(), onDrop: vi.fn() };
    engine.playNote(held({ when: whens[0], ...first }));
    engine.playNote(held({ when: whens[1] }));
    stall(1100);
    await wake();
    return { first, processor: processor() };
  };

  it('sounds the first for the frame before the second, and reports `onDone`', async () => {
    const { first, processor } = await pair([1000, 1000.005]);
    expect(processor.sounding()).toEqual([2]);
    expect(first.onDone).toHaveBeenCalledTimes(1);
    expect(first.onDrop).not.toHaveBeenCalled();
  });

  it('reports `stopped` when both start on one frame', async () => {
    const { first } = await pair([1000.001, 1000.005]);
    expect(first.onDrop.mock.calls).toEqual([['stopped']]);
    expect(first.onDone).not.toHaveBeenCalled();
  });
});

describe('a node play and a worklet play booked for one instant', () => {
  it('resolve in booking order on a one-voice bus: the later stays', async () => {
    const { engine, run, processor } = await harness({ voiceLimit: 1 });
    const buffer = { onDone: vi.fn(), onDrop: vi.fn() };
    engine.play(engine.register({ duration: 10 } as never), { loop: true, ...buffer });
    const note = engine.playNote(held({}));
    await run(50);
    expect(buffer.onDrop.mock.calls).toEqual([['stopped']]);
    expect(buffer.onDone).not.toHaveBeenCalled();
    expect(note.isPlaying()).toBe(true);
    expect(processor().sounding()).toEqual([2]);
    expect(engine.activeVoices()).toBe(1);
  });
});

describe('a late kept answer', () => {
  it('leaves a newer cut of the same voice in place', async () => {
    const { engine, run, stall, wake, node } = await harness({ voiceLimit: 1 });
    const a = engine.playNote(held({}));
    await run(25);
    const x = engine.playNote(held({ when: 100 }));
    await run(50);
    const cuts = () => node().posted.filter((m) => m.kind === 'cut');
    expect(cuts()).toEqual([{ kind: 'cut', id: 1, at: 0.1, by: 2 }]);
    // X goes before it starts, and Y books the cut of A in its place.
    x.stop();
    engine.playNote(held({ when: 150 }));
    await run(10);
    expect(cuts().at(-1)).toEqual({ kind: 'cut', id: 1, at: 0.15, by: 3 });
    // X's answer, late: it must not clear Y's cut on the engine's side.
    node().port.onmessage?.({ data: { kind: 'kept', id: 1, by: 2, at: 0.1 } });
    // Past Y's start, before the processor's ended for A arrives: the engine counts A out at its cut.
    stall(90);
    expect(engine.activeVoices()).toBe(1);
    await wake();
    expect(a.isPlaying()).toBe(false);
  });
});

describe('a bus of node voices and worklet voices under one limit', () => {
  const buffer = (seconds: number) => ({ duration: seconds }) as never;

  for (const order of ORDERS) {
    it(`counts node voices, and cuts a worklet voice for each start; ${order}`, async () => {
      const { engine, run, stall, wake, processor } = await harness({ voiceLimit: 2 });
      const node = engine.play(engine.register(buffer(10)));
      await run(25);
      const notes = [150, 250, 350].map((when) => engine.playNote(held({ when })));
      stall(400);
      expect(processor().peak()).toBe(1);
      expect(processor().sounding()).toEqual([4]);
      await wake(order);
      expect(node.isPlaying()).toBe(true);
      expect(notes.map((n) => n.isPlaying())).toEqual([false, false, true]);
      expect(engine.activeVoices()).toBe(2);
    });

    it(`goes one past when node voices fill the bus, and stops one of them on waking; ${order}`, async () => {
      const { engine, run, stall, wake, processor } = await harness({ voiceLimit: 2 });
      const a = engine.play(engine.register(buffer(10)));
      await run(25);
      const b = engine.play(engine.register(buffer(10)));
      await run(25);
      engine.playNote(held({ when: 200 }));
      const last = engine.playNote(held({ when: 300 }));
      stall(400);
      expect(processor().peak()).toBe(1);
      await wake(order);
      expect([a.isPlaying(), b.isPlaying(), last.isPlaying()]).toEqual([false, true, true]);
      expect(engine.activeVoices()).toBe(2);
    });

    it(`holds a one-voice bus when a late node voice starts after a worklet note the processor began; ${order}`, async () => {
      const { engine, stall, wake, run, processor } = await harness({ voiceLimit: 1 });
      const loop = engine.play(engine.register(buffer(10)), { when: 200, loop: true });
      const note = engine.playNote(held({ when: 300 }));
      stall(400);
      expect(processor().sounding()).toEqual([2]);
      await wake(order);
      await run(50);
      // The buffer, dispatched late, starts at 400 and takes the bus from the note that began at 300.
      expect([loop.isPlaying(), note.isPlaying()]).toEqual([true, false]);
      expect(processor().sounding()).toEqual([]);
      expect(engine.activeVoices()).toBe(1);
    });

    it(`counts no node voice that played out inside the stall; ${order}`, async () => {
      const { engine, run, stall, wake, processor } = await harness({ voiceLimit: 2 });
      engine.play(engine.register(buffer(0.1)));
      await run(25);
      const notes = [200, 300].map((when) => engine.playNote(held({ when })));
      stall(400);
      expect(processor().sounding()).toEqual([2, 3]);
      await wake(order);
      expect(notes.every((n) => n.isPlaying())).toBe(true);
      expect(engine.activeVoices()).toBe(2);
    });
  }

  it('tells the processor of a node voice that was playing before its bus had one, and when it ends', async () => {
    const { engine, run, node } = await harness({ voiceLimit: 2 });
    const voice = engine.play(engine.register(buffer(10)));
    await run(25);
    engine.playNote(held({ when: 1000 }));
    expect(node().posted[0]).toEqual({ kind: 'hold', id: 1, at: 0, until: 10 });
    voice.setRate(2);
    expect(node().posted.at(-1)).toEqual({ kind: 'hold', id: 1, at: 0, until: Infinity });
    voice.stop(50);
    expect(node().posted.at(-1)).toMatchObject({ kind: 'hold', id: 1, until: expect.closeTo(0.075, 9) });
    voice.stop();
    expect(node().posted.at(-1)).toEqual({ kind: 'free', id: 1 });
  });
});
