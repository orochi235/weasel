import { describe, expect, it } from 'vitest';
import { createAudioEngine } from './createAudioEngine';
import {
  createFakeAudioContext,
  type FakeGain, type FakePanner, type FakeSource,
} from './testing/fakeAudioContext';

function engineHarness(over: Record<string, unknown> = {}) {
  const ctx = createFakeAudioContext();
  let pass: (() => void) | null = null;
  const engine = createAudioEngine({
    context: ctx as never,
    setTimer: (cb) => { pass = cb; return 1; },
    clearTimer: () => { pass = null; },
    fetchFn: (async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })) as never,
    ...over,
  });
  return { ctx, engine, tick: () => pass?.() };
}

const endOfTask = (): Promise<void> => Promise.resolve();

function chainOf(source: FakeSource) {
  const panner = source.connectedTo[0] as FakePanner;
  return { panner, gain: panner.connectedTo[0] as FakeGain };
}

describe('createAudioEngine booking a voice already inside the window', () => {
  it('starts it at the end of the task, with no scheduler pass', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    ctx._advance(40);
    engine.play(sound, { when: engine.now() });
    await endOfTask();
    expect(ctx._sources).toHaveLength(1);
    expect(ctx._sources[0].started[0]).toBeCloseTo(0.04, 6);
    expect(engine.activeVoices()).toBe(1);
  });

  it('starts a voice with no `when` without a pass', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound);
    await endOfTask();
    expect(ctx._sources).toHaveLength(1);
  });

  it('leaves a voice beyond the window for a pass', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { when: 5000 });
    await endOfTask();
    expect(ctx._sources).toHaveLength(0);
    ctx._advance(4950);
    tick();
    expect(ctx._sources).toHaveLength(1);
  });

  it('is not booked a second time by the next pass', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound, { loop: true });
    await endOfTask();
    tick();
    tick();
    expect(ctx._sources).toHaveLength(1);
    expect(engine.activeVoices()).toBe(1);
  });

  it('plays a `when` already in the past now', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    ctx._advance(500);
    const voice = engine.play(sound, { when: 100, loop: true });
    await endOfTask();
    expect(ctx._sources).toHaveLength(1);
    expect(voice.isPlaying()).toBe(true);
  });

  it('plays a past `when` booked after a suspension ended', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    ctx._advance(200);
    ctx._setState('suspended');
    ctx._setState('running');
    const voice = engine.play(sound, { when: 100, loop: true });
    await endOfTask();
    expect(ctx._sources).toHaveLength(1);
    expect(voice.isPlaying()).toBe(true);
  });

  it('steals in `when` order, the same as a pass booking the same plays: the early voice plays until the late one', async () => {
    const run = async (book: (tick: () => void) => Promise<void>) => {
      const { ctx, engine, tick } = engineHarness({ voiceLimit: 1 });
      await engine.unlock();
      const sound = await engine.load('/a.wav');
      const late = engine.play(sound, { when: 80, loop: true });
      const early = engine.play(sound, { when: 20, loop: true });
      await book(tick);
      const source = ctx._sources.find((s) => s.started[0] === 0.02);
      return { late: late.isPlaying(), early: early.isPlaying(), cut: source?.stopped.at(-1) };
    };
    const onPass = await run(async (tick) => { tick(); });
    const atPlay = await run(endOfTask);
    expect(onPass).toEqual({ late: true, early: true, cut: 0.08 });
    expect(atPlay).toEqual(onPass);
  });

  it('applies gain, pan, rate and detune set on the handle before it starts', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { loop: true });
    voice.setGain(0.3);
    voice.setPan(-1);
    voice.setRate(2);
    voice.setDetune(-300);
    await endOfTask();
    const source = ctx._sources[0];
    const { gain, panner } = chainOf(source);
    expect(gain.gain.value).toBe(0.3);
    expect(panner.pan.value).toBe(-1);
    expect(source.playbackRate.value).toBe(2);
    expect(source.detune.value).toBe(-300);
  });

  it('keeps a finite end for a buffer voice retuned before it starts, so a later voice does not cut it', async () => {
    const { ctx, engine, tick } = engineHarness({ voiceLimit: 1 });
    await engine.unlock();
    // 100 ms at 48 kHz.
    const sound = engine.register(ctx.createBuffer(1, 4800, 48000) as never);
    const first = engine.play(sound, { when: 50 });
    await endOfTask();
    expect(ctx._sources).toHaveLength(1);
    // Before its start: at twice the rate it plays out at 100 ms, not at its ended event.
    first.setRate(2);
    engine.play(sound, { when: 110 });
    ctx._advance(30);
    tick();
    await endOfTask();
    expect(ctx._sources).toHaveLength(2);
    expect(ctx._sources[0].stopped).toEqual([]);
  });

  it('gives up a retuned buffer voice\'s end once it has started', async () => {
    const { ctx, engine, tick } = engineHarness({ voiceLimit: 1 });
    await engine.unlock();
    const sound = engine.register(ctx.createBuffer(1, 4800, 48000) as never);
    const first = engine.play(sound, { when: 0 });
    await endOfTask();
    ctx._advance(20);
    first.setRate(2);
    engine.play(sound, { when: 110 });
    ctx._advance(30);
    tick();
    await endOfTask();
    expect(ctx._sources[0].stopped.at(-1)).toBeCloseTo(0.11, 6);
  });

  it("keeps a buffer voice's known end when a retune leaves its effective rate as it was", async () => {
    const { ctx, engine, tick } = engineHarness({ voiceLimit: 1 });
    await engine.unlock();
    const sound = engine.register(ctx.createBuffer(1, 4800, 48000) as never);
    const first = engine.play(sound, { when: 0 });
    await endOfTask();
    ctx._advance(20);
    first.setRate(1);
    first.setDetune(0);
    engine.play(sound, { when: 110 });
    ctx._advance(30);
    tick();
    await endOfTask();
    // No steal cut: the first voice still ends at 100 ms, before the second starts.
    expect(ctx._sources[0].stopped.some((t) => Math.abs(t - 0.11) < 1e-6)).toBe(false);
    // Past its end with its ended event not yet delivered, it no longer counts as sounding.
    ctx.currentTime = 0.105;
    expect(engine.activeVoices()).toBe(0);
  });

  it('gives up the end for good once a real retune has, whatever same-rate calls follow', async () => {
    const { ctx, engine } = engineHarness({ voiceLimit: 1 });
    await engine.unlock();
    const sound = engine.register(ctx.createBuffer(1, 4800, 48000) as never);
    const first = engine.play(sound, { when: 0, loop: false });
    await endOfTask();
    ctx._advance(20);
    first.setRate(2);
    first.setRate(2);
    ctx.currentTime = 0.5;
    expect(engine.activeVoices()).toBe(1);
  });

  it('does not sound a voice stopped in the same task it was played', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound).stop();
    engine.play(sound, { cancelKey: 'k' });
    engine.cancelKey('k');
    await endOfTask();
    tick();
    expect(ctx._sources).toHaveLength(0);
    expect(engine.activeVoices()).toBe(0);
  });

  it('does not sound a voice played in the task that disposed the engine', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.play(sound);
    engine.dispose();
    await endOfTask();
    expect(ctx._sources).toHaveLength(0);
  });
});

describe('a start time already past', () => {
  for (const past of [-50, 20]) {
    it(`plays a buffer and a note from now, for ${past} ms with the clock at 40`, async () => {
      const { ctx, engine, tick } = engineHarness();
      await engine.unlock();
      const sound = await engine.load('/a.wav');
      ctx._advance(40);
      const buffer = engine.play(sound, { when: past });
      const note = engine.playNote({ pitch: 440, when: past });
      await endOfTask();
      tick();
      expect([buffer.isPlaying(), note.isPlaying()]).toEqual([true, true]);
      expect(ctx._sources[0].started[0]).toBeCloseTo(0.04, 9);
      expect(ctx._oscillators[0].started[0]).toBeCloseTo(0.04, 9);
    });
  }

  it("ranks a voice played with a past time by when it started, under 'oldest'", async () => {
    const { ctx, engine, tick } = engineHarness({ voiceLimit: 2 });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const a = engine.play(sound, { loop: true });
    await endOfTask();
    ctx._advance(100);
    // Catching up a cue stamped before A started: it still started after A.
    const b = engine.play(sound, { loop: true, when: -50 });
    await endOfTask();
    ctx._advance(100);
    engine.play(sound, { loop: true });
    await endOfTask();
    tick();
    expect([a.isPlaying(), b.isPlaying()]).toEqual([false, true]);
  });
});

describe('a steal still to come', () => {
  const held = (over: Record<string, unknown> = {}) => ({ pitch: 440, envelope: { attack: 0, release: 0 }, ...over });
  const lastStop = (node: { stopped: number[] }) => node.stopped.at(-1);

  async function stolen(over: Record<string, unknown> = {}) {
    const h = engineHarness({ voiceLimit: 1 });
    await h.engine.unlock();
    const victim = h.engine.playNote(held(over));
    await endOfTask();
    const thief = h.engine.playNote(held({ when: 50 }));
    await endOfTask();
    return { ...h, victim, thief, osc: h.ctx._oscillators[0] };
  }

  it('cuts the sounding voice at the thief\'s start, and gives it back when the thief is stopped first', async () => {
    const { victim, thief, osc, engine } = await stolen();
    expect(lastStop(osc)).toBe(0.05);
    thief.stop();
    expect(lastStop(osc)).toBeGreaterThan(1e9);
    expect(victim.isPlaying()).toBe(true);
    expect(engine.activeVoices()).toBe(1);
  });

  it('keeps the cut through a longer fade and a longer release of the stolen voice', async () => {
    const faded = await stolen();
    faded.victim.stop(500);
    expect(lastStop(faded.osc)).toBe(0.05);
    const released = await stolen({ envelope: { attack: 0, release: 200 } });
    released.victim.release();
    expect(lastStop(released.osc)).toBe(0.05);
  });

  it('cuts nothing from a voice that ends before the thief starts, and leaves its own stop', async () => {
    const { osc, victim } = await stolen({ duration: 30 });
    expect(osc.stopped).toEqual([expect.closeTo(0.03, 9)]);
    expect(victim.isPlaying()).toBe(true);
  });

  it('lets each of two thieves booked in turn take over at its own start', async () => {
    const { ctx, engine } = engineHarness({ voiceLimit: 1 });
    await engine.unlock();
    engine.playNote(held());
    await endOfTask();
    const first = engine.playNote(held({ when: 40 }));
    const second = engine.playNote(held({ when: 80 }));
    await endOfTask();
    expect(ctx._oscillators.map(lastStop)).toEqual([0.04, 0.08, undefined]);
    expect(first.isPlaying() && second.isPlaying()).toBe(true);
    second.stop();
    expect(lastStop(ctx._oscillators[1])).toBeGreaterThan(1e9);
    expect(lastStop(ctx._oscillators[0])).toBe(0.04);
  });
});

describe('createAudioEngine reading a booking\'s options', () => {
  it('calls the onDone given at booking, though the options object is reused before the start', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const calls: string[] = [];
    const opts: { when: number; onDone?: () => void } = { when: 5000, onDone: () => calls.push('first') };
    engine.play(sound, opts);
    opts.when = 6000;
    opts.onDone = () => calls.push('second');
    engine.play(sound, opts);
    ctx._advance(4950);
    tick();
    ctx._advance(1000);
    tick();
    expect(ctx._sources).toHaveLength(2);
    for (const s of ctx._sources) ctx._end(s);
    expect(calls).toEqual(['first', 'second']);
  });
});
