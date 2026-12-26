import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from './createAudioEngine';
import { createFakeAudioContext } from './testing/fakeAudioContext';
import { installFakeWorklet, type FakeWorklet } from './testing/fakeWorklet';
import type { AudioEngineOptions } from './types';
import type { ToProcessor } from './worklet/protocol';

let installed: FakeWorklet | null = null;
afterEach(() => { installed?.restore(); installed = null; });

async function harness(over: AudioEngineOptions = {}, { load = true } = {}) {
  const ctx = createFakeAudioContext();
  const worklet = installFakeWorklet(ctx);
  installed = worklet;
  let pass: (() => void) | null = null;
  const engine = createAudioEngine({
    context: ctx as never,
    setTimer: (cb) => { pass = cb; return 1; },
    clearTimer: () => { pass = null; },
    synthVoices: 'worklet',
    ...over,
  });
  if (load) worklet._load();
  await (load ? engine.unlock() : ctx.resume());
  const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
  const run = async (ms: number) => {
    await flush();
    for (let t = 0; t < ms; t += 25) {
      ctx._advance(25);
      pass?.();
      await flush();
    }
  };
  const node = () => worklet.nodes[0];
  const posted = (kind: ToProcessor['kind']) => node().posted.filter((m) => m.kind === kind);
  return { ctx, engine, worklet, run, flush, node, posted };
}

describe("synthVoices: 'worklet'", () => {
  it('leaves the default on nodes, and makes no worklet node', async () => {
    const { ctx, engine, worklet, run } = await harness({ synthVoices: undefined });
    engine.playNote({ pitch: 440, duration: 50 });
    await run(25);
    expect(worklet.nodes).toHaveLength(0);
    expect(ctx._oscillators).toHaveLength(1);
  });

  it('posts a note when it is played, not when it comes due, at its level and pan', async () => {
    const { ctx, engine, node } = await harness();
    engine.playNote({ pitch: 'A4', when: 500, gain: 0.5, pan: -0.25, duration: 100, onDone: () => {} });
    expect(ctx._oscillators).toHaveLength(0);
    expect(node().name).toBe('weasel-voices');
    expect(node().processorOptions).toEqual({ limit: 32, steal: 'oldest' });
    expect(node().posted).toEqual([{
      kind: 'note', id: 1, at: 0.5, level: 0.5, pan: -0.25, rate: 1, detune: 0,
      patch: { pitch: 'A4', wave: undefined, envelope: undefined, glide: undefined, filter: undefined, duration: 100 },
    }]);
  });

  it('posts a note played with a time already past for now', async () => {
    const { ctx, engine, posted } = await harness();
    ctx._advance(40);
    engine.playNote({ pitch: 440, when: -50 });
    engine.playNote({ pitch: 440, when: 20 });
    const at = posted('note').map((m) => (m as { at: number }).at);
    expect(at).toHaveLength(2);
    for (const t of at) expect(t).toBeCloseTo(ctx.currentTime, 9);
  });

  it('ramps the gain of a voice still waiting to start from the call, as on nodes', async () => {
    const { ctx, engine, posted } = await harness();
    const voice = engine.playNote({ pitch: 440, when: 2000, gain: 0.2 });
    voice.setGain(1, 3000);
    voice.setGain(1, 1000);
    expect(posted('level')).toEqual([
      { kind: 'level', id: 1, value: 1, end: ctx.currentTime + 3 },
      { kind: 'level', id: 1, value: 1, end: ctx.currentTime + 1 },
    ]);
  });

  it('leaves a sounding voice alone when an immediate booking on a full bus throws', async () => {
    let fail = false;
    const { engine, run, posted } = await harness({
      voiceLimit: 1,
      random: () => { if (fail) throw new Error('no entropy'); return 0.5; },
    });
    const held = engine.playNote({ pitch: 440 });
    await run(25);
    fail = true;
    expect(() => engine.playNoise({ noise: 'white' })).toThrow('no entropy');
    expect(posted('stop')).toEqual([]);
    expect(posted('noise')).toEqual([]);
    expect(held.isPlaying()).toBe(true);
    expect(engine.activeVoices()).toBe(1);
  });

  it('builds no half-made bus when its processor cannot be wired in, and tries afresh next time', async () => {
    const { engine, worklet, run } = await harness();
    const Real = globalThis.AudioWorkletNode;
    let refuse = true;
    globalThis.AudioWorkletNode = function Refusing(...args: ConstructorParameters<typeof AudioWorkletNode>) {
      const n = new Real(...args) as unknown as { connect: () => void };
      if (refuse) n.connect = () => { throw new Error('refused'); };
      return n;
    } as never;
    try {
      expect(() => engine.playNote({ pitch: 440 })).toThrow('refused');
      expect(worklet.nodes[0].port.onmessage).toBeNull();
      expect(engine.activeVoices()).toBe(0);
      refuse = false;
      const note = engine.playNote({ pitch: 440 });
      await run(25);
      expect(worklet.nodes).toHaveLength(2);
      expect(worklet.nodes[1].connectedTo).toHaveLength(1);
      expect(worklet.nodes[1].posted.map((m) => m.kind)).toEqual(['note']);
      expect(note.isPlaying()).toBe(true);
    } finally {
      globalThis.AudioWorkletNode = Real;
    }
  });

  it('plays a bus on nodes once its processor fails, settling what it had booked', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx, engine, run, node, worklet, flush } = await harness();
    const sounding = { onDone: vi.fn(), onDrop: vi.fn() };
    const waiting = { onDone: vi.fn(), onDrop: vi.fn() };
    engine.playNote({ pitch: 440, ...sounding });
    engine.playNote({ pitch: 440, when: 500, ...waiting });
    await run(25);
    const dead = node();
    (dead as unknown as { onprocessorerror: () => void }).onprocessorerror();
    await flush();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(sounding.onDone).toHaveBeenCalledTimes(1);
    expect(waiting.onDrop).toHaveBeenCalledWith('failed');
    expect(waiting.onDone).not.toHaveBeenCalled();
    expect(engine.activeVoices()).toBe(0);
    expect(dead.connectedTo).toEqual([]);
    const posts = dead.posted.length;
    const later = engine.playNote({ pitch: 440 });
    await run(25);
    expect(ctx._oscillators).toHaveLength(1);
    expect(worklet.nodes).toHaveLength(1);
    expect(dead.posted).toHaveLength(posts);
    expect(later.isPlaying()).toBe(true);
    await run(1000);
    expect(waiting.onDone).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('runs one processor per bus, wired into that bus', async () => {
    const { engine, worklet } = await harness();
    engine.playNote({ pitch: 440 });
    engine.playNoise({ noise: 'white', bus: 'music' });
    engine.playNote({ pitch: 220, bus: 'music' });
    expect(worklet.nodes).toHaveLength(2);
    expect(worklet.nodes[1].posted.map((m) => m.kind)).toEqual(['noise', 'note']);
    expect(worklet.nodes[0].connectedTo[0]).not.toBe(worklet.nodes[1].connectedTo[0]);
  });

  it('seeds noise from the engine random', async () => {
    const { engine, posted } = await harness({ random: () => 0.75 });
    engine.playNoise({ noise: 'pink', duration: 50 });
    expect(posted('noise')[0]).toMatchObject({ seed: 0.75, patch: { noise: 'pink', duration: 50 } });
  });

  it('drops a noise voice as disposed when the random callback disposes the engine, posting nothing', async () => {
    let dispose: (() => void) | null = null;
    const { engine, worklet } = await harness({ random: () => { dispose?.(); return 0.5; } });
    dispose = () => engine.dispose();
    const onDrop = vi.fn();
    engine.playNoise({ noise: 'white', onDrop });
    await Promise.resolve();
    expect(onDrop.mock.calls).toEqual([['disposed']]);
    expect(worklet.nodes.flatMap((n) => n.posted.filter((m) => m.kind === 'noise'))).toEqual([]);
  });

  it('throws on a bad pitch at the call, as a node voice does', async () => {
    const { engine, worklet } = await harness();
    expect(() => engine.playNote({ pitch: 'H9' })).toThrow();
    expect(worklet.nodes).toHaveLength(0);
  });

  it('takes a pool slot when it comes due, and steals as a node voice does', async () => {
    const { engine, run, posted } = await harness({ voiceLimit: 1 });
    const first = engine.playNote({ pitch: 440 });
    engine.playNote({ pitch: 660, when: 200 });
    await run(25);
    expect(engine.activeVoices()).toBe(1);
    expect(posted('cut')).toEqual([]);
    await run(75);
    expect(engine.activeVoices()).toBe(1);
    expect(posted('stop')).toEqual([]);
    expect(posted('cut')).toEqual([{ kind: 'cut', id: 1, at: 0.2, by: 2 }]);
    expect(first.isPlaying()).toBe(true);
  });

  it('sends pan, position and gain as events', async () => {
    const { ctx, engine, run, posted } = await harness();
    const voice = engine.playNote({ pitch: 440, position: { x: 0, y: 0 } });
    await run(25);
    voice.setPan(0.5);
    voice.setGain(0.25, 100);
    voice.setPosition({ x: 400, y: 0 });
    expect(posted('pan')).toEqual([
      { kind: 'pan', id: 1, value: 0.5 },
      { kind: 'pan', id: 1, value: expect.any(Number) },
    ]);
    const pans = posted('pan');
    expect((pans[1] as { value: number }).value).toBeGreaterThan(0);
    const levels = posted('level') as { value: number; end: number }[];
    // An explicit pan drops the position's distance gain.
    expect(levels[0]).toEqual({ kind: 'level', id: 1, value: 1, end: 0 });
    expect(levels[1]).toEqual({ kind: 'level', id: 1, value: 0.25, end: ctx.currentTime + 0.1 });
    // Moving sets the distance gain at once, then keeps the ramp running to the same end.
    expect(levels[2].end).toBe(0);
    expect(levels[3].value).toBeCloseTo(0.25 * (levels[2].value / 1), 9);
    expect(levels[3].end).toBeCloseTo(ctx.currentTime + 0.1, 9);
  });

  it('reports no lateness for a worklet voice whose pass came late, as it was not', async () => {
    const onLate = vi.fn();
    const { ctx, engine, run } = await harness({ onLate });
    engine.playNote({ pitch: 440, when: 300 });
    engine.playNote({ pitch: 440, when: 300, bus: 'music' });
    ctx._advance(600);
    await run(25);
    expect(engine.activeVoices()).toBe(2);
    expect(onLate).not.toHaveBeenCalled();
  });

  it('retunes a voice booked for later', async () => {
    const { engine, posted } = await harness();
    engine.playNote({ pitch: 440, when: 1000 }).setDetune(100);
    expect(posted('retune')).toEqual([{ kind: 'retune', id: 1, rate: 1, detune: 100 }]);
  });

  it('fades out on stop(fadeMs) and ends when the processor says so', async () => {
    const { ctx, engine, run, node, posted } = await harness();
    const onDone = vi.fn();
    const voice = engine.playNote({ pitch: 440, onDone });
    await run(25);
    voice.stop(50);
    expect(posted('level').at(-1)).toEqual({ kind: 'level', id: 1, value: 0, end: ctx.currentTime + 0.05 });
    expect(posted('stop')).toEqual([{ kind: 'stop', id: 1, at: expect.closeTo(ctx.currentTime + 0.05, 9) }]);
    expect(voice.isPlaying()).toBe(true);
    node()._ended(1);
    await Promise.resolve();
    expect(voice.isPlaying()).toBe(false);
    expect(onDone).toHaveBeenCalledOnce();
    expect(engine.activeVoices()).toBe(0);
  });

  it('releases a sounding voice, and cancels one released before it comes due', async () => {
    const { engine, run, posted, flush } = await harness();
    const sounding = engine.playNote({ pitch: 440 });
    const onDrop = vi.fn();
    const later = engine.playNote({ pitch: 660, when: 1000, onDrop });
    await run(25);
    sounding.release();
    later.release();
    await flush();
    expect(posted('release')).toEqual([{ kind: 'release', id: 1 }]);
    expect(posted('stop')).toEqual([{ kind: 'stop', id: 2, at: 0 }]);
    expect(onDrop).toHaveBeenCalledWith('stopped');
  });

  // The audio clock passed the voice's time, so the processor is playing it,
  // but no scheduler pass has run since: a main-thread stall.
  async function startedInAStall(over: AudioEngineOptions = {}) {
    const h = await harness(over);
    const onDone = vi.fn();
    const onDrop = vi.fn();
    const voice = h.engine.playNote({ pitch: 440, when: 150, onDone, onDrop });
    h.ctx._advance(400);
    return { ...h, voice, onDone, onDrop };
  }

  it('releases, not cuts, a voice the processor started inside a stall', async () => {
    const { voice, posted, node, flush, onDone, onDrop, engine } = await startedInAStall();
    voice.release();
    await flush();
    expect(posted('release')).toEqual([{ kind: 'release', id: 1 }]);
    expect(posted('stop')).toEqual([]);
    expect(voice.isPlaying()).toBe(true);
    expect(engine.activeVoices()).toBe(1);
    node()._ended(1);
    await flush();
    expect(onDone).toHaveBeenCalledOnce();
    expect(onDrop).not.toHaveBeenCalled();
    expect(engine.activeVoices()).toBe(0);
  });

  it('fades, not cuts, a voice the processor started inside a stall', async () => {
    const { ctx, voice, posted, flush, onDrop, run } = await startedInAStall();
    voice.stop(50);
    await flush();
    expect(posted('stop')).toEqual([{ kind: 'stop', id: 1, at: ctx.currentTime + 0.05 }]);
    expect(posted('level').at(-1)).toMatchObject({ value: 0, end: ctx.currentTime + 0.05 });
    // The pass that finally runs does not start it a second time.
    await run(25);
    expect(posted('note')).toHaveLength(1);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('reports a hard stop of a voice started inside a stall as done, not dropped', async () => {
    const { voice, node, flush, onDone, onDrop } = await startedInAStall();
    voice.stop();
    node()._ended(1);
    await flush();
    expect(onDrop).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('reports a cancelKey of a voice started inside a stall as done, not dropped', async () => {
    const h = await harness();
    const onDone = vi.fn();
    const onDrop = vi.fn();
    h.engine.playNote({ pitch: 440, when: 150, cancelKey: 'k', onDone, onDrop });
    h.ctx._advance(400);
    h.engine.cancelKey('k');
    h.node()._ended(1);
    await h.flush();
    expect(onDrop).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('reports stopAll of a voice started inside a stall as done, not dropped', async () => {
    const { engine, node, onDone, onDrop, flush } = await startedInAStall();
    engine.stopAll();
    node()._ended(1);
    await flush();
    expect(onDrop).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('finishes disposing before a voice it ends reports done, so a throwing onDone cannot cut it short', async () => {
    const { ctx, engine, run, flush } = await harness();
    engine.playNote({ pitch: 440, onDone: () => { throw new Error('from onDone'); } });
    await run(25);
    const failures: unknown[] = [];
    const prior = globalThis.queueMicrotask;
    globalThis.queueMicrotask = (fn) => prior(() => { try { fn(); } catch (err) { failures.push(err); } });
    try {
      expect(() => engine.dispose()).not.toThrow();
      expect(ctx.destination.connectedFrom).toEqual([]);
      await flush();
    } finally {
      globalThis.queueMicrotask = prior;
    }
    expect(failures).toHaveLength(1);
  });

  it('reports dispose of a voice started inside a stall as done, not dropped', async () => {
    const { engine, onDone, onDrop, flush } = await startedInAStall();
    engine.dispose();
    await flush();
    expect(onDrop).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('still cancels a voice released before its time', async () => {
    const { engine, ctx, posted, flush } = await harness();
    const onDrop = vi.fn();
    const voice = engine.playNote({ pitch: 440, when: 500, onDrop });
    ctx._advance(200);
    voice.release();
    await flush();
    expect(posted('stop')).toEqual([{ kind: 'stop', id: 1, at: 0 }]);
    expect(onDrop).toHaveBeenCalledWith('stopped');
  });

  it('cancels a voice released inside the lookahead, after the scheduler started it but before it sounds', async () => {
    const { engine, run, posted, flush } = await harness();
    const onDrop = vi.fn();
    const voice = engine.playNote({ pitch: 440, when: 80, onDrop });
    await run(25);
    voice.release();
    await flush();
    expect(posted('release')).toEqual([]);
    expect(posted('stop').map((e) => (e as { id: number }).id)).toEqual([1]);
    expect(onDrop).toHaveBeenCalledWith('stopped');
  });

  it('ends each held voice once when a context of the caller\'s is closed directly, and stays safe to dispose', async () => {
    const { ctx, engine, run, flush } = await harness();
    const note = { onDone: vi.fn(), onDrop: vi.fn() };
    const buffer = { onDone: vi.fn(), onDrop: vi.fn() };
    const waiting = { onDone: vi.fn(), onDrop: vi.fn() };
    engine.playNote({ pitch: 440, ...note });
    engine.play(engine.register({ duration: 10 } as never), { loop: true, ...buffer });
    engine.playNote({ pitch: 440, when: 5000, ...waiting });
    await run(50);
    await ctx.close();
    await flush();
    // A closed context renders nothing more: no processor's ended, and no source's onended, is coming.
    for (const cb of [note, buffer]) {
      expect(cb.onDone).toHaveBeenCalledTimes(1);
      expect(cb.onDrop).not.toHaveBeenCalled();
    }
    expect(waiting.onDrop.mock.calls).toEqual([['stopped']]);
    expect(engine.activeVoices()).toBe(0);
    engine.dispose();
    await flush();
    for (const cb of [note, buffer, waiting]) expect(cb.onDone.mock.calls.length + cb.onDrop.mock.calls.length).toBe(1);
  });

  it('ends a voice the processor finished before the scheduler reached it', async () => {
    const { engine, run, node, flush } = await harness();
    const onDone = vi.fn();
    const voice = engine.playNote({ pitch: 440, duration: 5, when: 150, onDone });
    node()._ended(1);
    await run(150);
    await flush();
    expect(onDone).toHaveBeenCalledOnce();
    expect(voice.isPlaying()).toBe(false);
    expect(engine.activeVoices()).toBe(0);
  });

  it('plays on nodes until the processor has loaded', async () => {
    const { ctx, engine, worklet, run } = await harness({}, { load: false });
    engine.playNote({ pitch: 440, duration: 50 });
    await run(25);
    expect(ctx._oscillators).toHaveLength(1);
    worklet._load();
    await engine.unlock();
    engine.playNote({ pitch: 440, duration: 50 });
    await run(25);
    expect(ctx._oscillators).toHaveLength(1);
    expect(worklet.nodes).toHaveLength(1);
  });

  it('stays on nodes, with a warning, when the processor fails to load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx, engine, worklet, run } = await harness({}, { load: false });
    worklet._load(new Error('blocked'));
    await engine.unlock();
    engine.playNote({ pitch: 440, duration: 50 });
    await run(25);
    expect(ctx._oscillators).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('blocked'));
    warn.mockRestore();
  });

  it('tells the processor to stop on dispose, and unplugs it', async () => {
    const { engine, node, run } = await harness();
    engine.playNote({ pitch: 440 });
    await run(25);
    engine.dispose();
    expect(node().posted.slice(-2)).toEqual([{ kind: 'stop', id: 1, at: 0 }, { kind: 'dispose' }]);
    expect(node().disconnected).toBe(true);
  });

  it('reports a sounding voice done on dispose, though the processor can no longer answer', async () => {
    const { engine, run, flush } = await harness();
    const onDone = vi.fn();
    engine.playNote({ pitch: 440, onDone });
    await run(25);
    engine.dispose();
    await flush();
    expect(onDone).toHaveBeenCalledOnce();
  });
});
