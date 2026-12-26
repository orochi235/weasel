import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from './createAudioEngine';
import { createFakeAudioContext } from './testing/fakeAudioContext';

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

function callbacks() {
  const onDone = vi.fn();
  const onDrop = vi.fn();
  return { onDone, onDrop };
}

describe('a voice that never played', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('reports `unready` and holds nothing for a missing sound handle', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine, tick } = engineHarness();
    await engine.unlock();
    const cb = callbacks();
    const voice = engine.play(undefined as never, cb);
    tick();
    await endOfTask();
    expect(cb.onDrop.mock.calls).toEqual([['unready']]);
    expect(voice.isPlaying()).toBe(false);
    expect(warn).toHaveBeenCalled();
  });

  it('reports `unready` for a sound the engine has freed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.free(sound);
    const cb = callbacks();
    engine.play(sound, cb);
    tick();
    await endOfTask();
    expect(cb.onDrop.mock.calls).toEqual([['unready']]);
  });

  it('reports `locked` when the context is not running', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine } = engineHarness();
    const sound = await engine.load('/a.wav');
    const cb = callbacks();
    engine.play(sound, cb);
    // Not from inside `play()`: the caller does not have its handle yet.
    expect(cb.onDrop).not.toHaveBeenCalled();
    await endOfTask();
    expect(cb.onDrop.mock.calls).toEqual([['locked']]);
    expect(cb.onDone).not.toHaveBeenCalled();
  });

  it('throws on an unknown bus before the context runs and after dispose, as it does once unlocked', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine } = engineHarness();
    const sound = await engine.load('/a.wav');
    const cb = callbacks();
    expect(() => engine.play(sound, { ...cb, bus: 'sfxx' })).toThrow(/unknown bus "sfxx"/);
    expect(() => engine.playNote({ pitch: 220, bus: 'sfxx' })).toThrow(/unknown bus "sfxx"/);
    engine.dispose();
    expect(() => engine.play(sound, { ...cb, bus: 'sfxx' })).toThrow(/unknown bus "sfxx"/);
    await endOfTask();
    expect(cb.onDrop).not.toHaveBeenCalled();
  });

  it('reports `disposed` for a play after dispose, and for one still waiting at dispose', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const waiting = callbacks();
    engine.play(sound, { ...waiting, when: 5000 });
    engine.dispose();
    const after = callbacks();
    engine.playNote({ pitch: 440, ...after });
    await endOfTask();
    expect(waiting.onDrop.mock.calls).toEqual([['disposed']]);
    expect(after.onDrop.mock.calls).toEqual([['disposed']]);
    expect(waiting.onDone).not.toHaveBeenCalled();
  });

  it('reports `stopped` when it is stopped before it came due, by handle or by key', async () => {
    const { engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const byHandle = callbacks();
    const byKey = callbacks();
    const voice = engine.play(sound, { ...byHandle, when: 5000 });
    engine.playNoise({ noise: 'white', ...byKey, when: 5000, cancelKey: 'k' });
    voice.stop();
    voice.stop();
    engine.cancelKey('k');
    tick();
    await endOfTask();
    expect(byHandle.onDrop.mock.calls).toEqual([['stopped']]);
    expect(byKey.onDrop.mock.calls).toEqual([['stopped']]);
    expect(byHandle.onDone).not.toHaveBeenCalled();
  });

  it('reports `stopped` when stopped inside the lookahead before it is heard, by handle, key or stopAll', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const byHandle = callbacks();
    const byKey = callbacks();
    const byAll = callbacks();
    const voice = engine.play(sound, { ...byHandle, when: 50 });
    engine.play(sound, { ...byKey, when: 50, cancelKey: 'k' });
    tick();
    await endOfTask();
    voice.stop();
    engine.cancelKey('k');
    engine.play(sound, { ...byAll, when: 50 });
    tick();
    await endOfTask();
    engine.stopAll();
    // A stopped source's `onended` fires from the clock.
    ctx._advance(200);
    await endOfTask();
    for (const cb of [byHandle, byKey, byAll]) {
      expect(cb.onDrop.mock.calls).toEqual([['stopped']]);
      expect(cb.onDone).not.toHaveBeenCalled();
    }
  });

  it('reports `unready` when its sound is not loaded in this engine', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const other = engineHarness();
    const foreign = await other.engine.load('/a.wav');
    const { engine, tick } = engineHarness();
    await engine.unlock();
    const cb = callbacks();
    engine.play(foreign, cb);
    tick();
    await endOfTask();
    expect(cb.onDrop.mock.calls).toEqual([['unready']]);
  });

  it('reports `failed` when its node throws as it starts', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const createBufferSource = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = () => {
      const source = createBufferSource();
      source.start = () => { throw new RangeError('start time is negative'); };
      return source;
    };
    const cb = callbacks();
    engine.play(sound, cb);
    tick();
    await endOfTask();
    expect(cb.onDrop.mock.calls).toEqual([['failed']]);
    expect(cb.onDone).not.toHaveBeenCalled();
  });

  it('reports `stopped` once, and fires no callback, when the context closes before its statechange arrives', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const cb = callbacks();
    const fire = vi.fn();
    engine.schedule(engine.now(), fire);
    engine.play(sound, cb);
    // `close()` has changed the state; its statechange event is still queued.
    (ctx as { state: string }).state = 'closed';
    for (let i = 0; i < 5; i++) await endOfTask();
    expect(fire).not.toHaveBeenCalled();
    expect(ctx._sources).toHaveLength(0);
    (ctx as { state: string }).state = 'running';
    ctx._setState('closed');
    for (let i = 0; i < 5; i++) await endOfTask();
    expect(cb.onDrop.mock.calls).toEqual([['stopped']]);
    expect(fire).not.toHaveBeenCalled();
  });

  it('reports `stale` when it came due while the context was suspended', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const cb = callbacks();
    engine.play(sound, { ...cb, when: 500 });
    ctx._advance(1000);
    ctx._setState('suspended');
    ctx._setState('running');
    tick();
    await endOfTask();
    expect(cb.onDrop.mock.calls).toEqual([['stale']]);
  });
});

describe('a voice cut at its own start', () => {
  it('reports `stopped`, and no `onDone`, when a node voice due with it takes its one slot at once', async () => {
    const { ctx, engine, tick } = engineHarness({ voiceLimit: 1 });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const first = callbacks();
    const second = callbacks();
    engine.play(sound, { ...first, when: 200, loop: true });
    engine.play(sound, { ...second, when: 200, loop: true });
    // Dispatched at their time, the clock unchanged between the two claims.
    ctx._advance(200);
    tick();
    ctx._advance(10);
    await endOfTask();
    expect(first.onDrop.mock.calls).toEqual([['stopped']]);
    expect(first.onDone).not.toHaveBeenCalled();
    expect(second.onDrop).not.toHaveBeenCalled();
    expect(engine.activeVoices()).toBe(1);
  });
});

describe('a voice cut within a sample of its start', () => {
  // At 48 kHz: 1000 ms is frame 48000; 1000.001 and 1000.005 both first sound on frame 48001.
  const pair = async (whens: [number, number]) => {
    const { ctx, engine, tick } = engineHarness({ voiceLimit: 1 });
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const first = callbacks();
    engine.play(sound, { ...first, when: whens[0], loop: true });
    engine.play(sound, { when: whens[1], loop: true });
    for (let t = 0; t < 1100; t += 25) {
      ctx._advance(25);
      tick();
      await endOfTask();
    }
    return first;
  };

  it('reports `onDone` when the cut falls a frame after its start', async () => {
    const first = await pair([1000, 1000.005]);
    expect(first.onDone).toHaveBeenCalledTimes(1);
    expect(first.onDrop).not.toHaveBeenCalled();
  });

  it('reports `stopped` when its start and the cut fall on one frame', async () => {
    const first = await pair([1000.001, 1000.005]);
    expect(first.onDrop.mock.calls).toEqual([['stopped']]);
    expect(first.onDone).not.toHaveBeenCalled();
  });
});

describe('a voice that played', () => {
  it('ends with `onDone` and no `onDrop`, however it was ended', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const stopped = callbacks();
    const voice = engine.play(sound, { ...stopped, loop: true });
    tick();
    voice.stop();
    ctx._advance(10);
    await endOfTask();
    expect(stopped.onDone).toHaveBeenCalledTimes(1);
    expect(stopped.onDrop).not.toHaveBeenCalled();
  });
});
