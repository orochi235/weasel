import { describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from './createAudioEngine';
import { createFakeAudioContext, type FakeNode } from './testing/fakeAudioContext';
import { testNode } from './testing/graphHarness';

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

const flush = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0); });

describe('createAudioEngine disposal', () => {
  it('resolves an unlock whose resume a dispose cut short', async () => {
    const { ctx, engine } = engineHarness();
    let refuse: () => void = () => {};
    ctx._setState('suspended');
    ctx.resume = () => new Promise<void>((_, reject) => { refuse = () => reject(new Error('AudioContext is closed.')); });
    const unlocked = engine.unlock();
    engine.dispose();
    refuse();
    await expect(unlocked).resolves.toBeUndefined();
  });

  it('drops a play after dispose instead of building a silent zombie', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    engine.dispose();
    const voice = engine.play(sound);
    tick();
    expect(voice.isPlaying()).toBe(false);
    expect(ctx._sources).toHaveLength(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('stops the voices that are still playing', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const voice = engine.play(sound, { loop: true });
    tick();
    engine.dispose();
    expect(voice.isPlaying()).toBe(false);
    expect(ctx._sources[0].stopped).toHaveLength(1);
    expect(engine.activeVoices()).toBe(0);
  });

  it('removes its gesture listeners', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { engine } = engineHarness();
    engine.dispose();
    expect(remove.mock.calls.map((c) => c[0]))
      .toEqual(expect.arrayContaining(['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']));
    remove.mockRestore();
  });

  it('unsubscribes from a context it does not own', () => {
    const { ctx, engine } = engineHarness();
    expect(ctx._listenerCount()).toBe(1);
    engine.dispose();
    expect(ctx._listenerCount()).toBe(0);
  });

  it('does not resume a disposed engine', async () => {
    const { ctx, engine } = engineHarness();
    engine.dispose();
    await engine.unlock();
    expect(ctx.state).toBe('suspended');
  });

  it('unwires master from the destination, and only once', () => {
    const { ctx, engine } = engineHarness();
    expect(ctx.destination.connectedFrom).toHaveLength(1);
    engine.dispose();
    engine.dispose();
    expect(ctx.destination.connectedFrom).toEqual([]);
  });

  it("finishes tearing down when a graph def's dispose hook throws, then rethrows", () => {
    const { ctx, engine } = engineHarness();
    const [bad, good] = [testNode(ctx, [], true), testNode(ctx, [], true)];
    bad.dispose.mockImplementation(() => { throw new Error('hook'); });
    engine.graph().add('bad', bad.def);
    engine.graph().add('good', good.def);
    expect(() => engine.dispose()).toThrow('hook');
    expect(good.dispose).toHaveBeenCalledTimes(1);
    expect(ctx.destination.connectedFrom).toEqual([]);
  });

  it("lets go of a stopped graph whose def's dispose hook throws", async () => {
    const { ctx, engine } = engineHarness();
    const bad = testNode(ctx, [], true);
    bad.dispose.mockImplementation(() => { throw new Error('hook'); });
    const g = engine.graph();
    g.add('bad', bad.def);
    expect(() => g.dispose()).toThrow('hook');
    await flush();
    expect(() => engine.dispose()).not.toThrow();
    expect(bad.dispose).toHaveBeenCalledTimes(1);
  });

  it('fires nothing more of a batch once a callback in it disposes the engine or cancels a key', async () => {
    for (const end of ['dispose', 'cancelKey'] as const) {
      const { engine, tick } = engineHarness();
      await engine.unlock();
      const second = vi.fn();
      engine.schedule(0, () => { if (end === 'dispose') engine.dispose(); else engine.cancelKey('k'); });
      engine.schedule(1, second, 'k');
      tick();
      expect(second).not.toHaveBeenCalled();
      engine.dispose();
    }
  });

  it('disposes the analyser taps it handed out', () => {
    const { engine } = engineHarness();
    const tap = engine.analyser('music');
    const node = tap.node as never as FakeNode;
    expect(node.connectedFrom).toHaveLength(1);
    engine.dispose();
    expect(node.connectedFrom).toEqual([]);
  });

  it('refuses to load, decode or register once disposed, fetching nothing', async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
    const { ctx, engine } = engineHarness({ fetchFn });
    engine.dispose();
    await expect(engine.load('/a.wav')).rejects.toThrow(/disposed/);
    await expect(engine.loadAll({ a: '/a.wav' })).rejects.toThrow(/disposed/);
    await expect(engine.decode(new ArrayBuffer(8))).rejects.toThrow(/disposed/);
    expect(() => engine.register(ctx.createBuffer(1, 8, 48000) as never)).toThrow(/disposed/);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('createAudioEngine automatic unlock', () => {
  it('keeps listening when a gesture did not start the context, and resumes on the one that does', async () => {
    const { ctx, engine } = engineHarness();
    const resume = ctx.resume.bind(ctx);
    let allowed = false;
    ctx.resume = async () => { if (allowed) await resume(); };

    // What a first tap sends before the browser grants activation on touch.
    window.dispatchEvent(new Event('pointerdown'));
    await flush();
    expect(ctx.state).toBe('suspended');

    allowed = true;
    window.dispatchEvent(new Event('pointerup'));
    await flush();
    expect(ctx.state).toBe('running');
    engine.dispose();
  });

  it('resumes on a gesture a control stops from propagating', async () => {
    const { ctx, engine } = engineHarness();
    const control = document.createElement('button');
    document.body.append(control);
    control.addEventListener('click', (e) => e.stopPropagation());
    control.dispatchEvent(new Event('click', { bubbles: true }));
    await flush();
    expect(ctx.state).toBe('running');
    control.remove();
    engine.dispose();
  });

  it('removes the capture listeners it added, so a dispose leaves nothing listening', async () => {
    const { ctx, engine } = engineHarness();
    engine.dispose();
    const resume = vi.spyOn(ctx, 'resume');
    window.dispatchEvent(new Event('pointerup'));
    await flush();
    expect(resume).not.toHaveBeenCalled();
  });

  it.each(['touchend', 'click', 'keydown'])('resumes on %s', async (type) => {
    const { ctx, engine } = engineHarness();
    window.dispatchEvent(new Event(type));
    await flush();
    expect(ctx.state).toBe('running');
    engine.dispose();
  });

  it('stops listening once the context runs', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    const resume = vi.spyOn(ctx, 'resume');
    ctx.state = 'suspended';                           // no statechange: nothing re-arms
    window.dispatchEvent(new Event('pointerup'));
    await flush();
    expect(resume).not.toHaveBeenCalled();
    engine.dispose();
  });
});

describe('createAudioEngine re-suspension', () => {
  it('stops listening for gestures once the context closes', async () => {
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    const resume = vi.spyOn(ctx, 'resume');
    ctx._setState('closed');                           // the consumer closed its own context
    window.dispatchEvent(new Event('pointerdown'));
    await flush();
    expect(resume).not.toHaveBeenCalled();
    engine.dispose();
  });

  it('listens for no gesture on a context that is already closed', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'closed';
    const add = vi.spyOn(window, 'addEventListener');
    const engine = createAudioEngine({ context: ctx as never, setTimer: () => 1, clearTimer: () => {} });
    expect(add.mock.calls.map(([type]) => type)).not.toContain('pointerdown');
    add.mockRestore();
    engine.dispose();
  });

  it('arms no scheduler pass on a context that is already closed', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'closed';
    const setTimer = vi.fn(() => 1);
    const engine = createAudioEngine({ context: ctx as never, setTimer, clearTimer: () => {} });
    expect(setTimer).not.toHaveBeenCalled();
    engine.dispose();
  });

  it('stops its scheduler passes once the context closes', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const live = new Set<number>();
    let next = 0;
    const engine = createAudioEngine({
      context: ctx as never,
      setTimer: () => { next += 1; live.add(next); return next; },
      clearTimer: (h) => { live.delete(h as number); },
    });
    expect(live.size).toBe(1);
    ctx._setState('closed');
    expect(live.size).toBe(0);
    engine.dispose();
  });

  it('re-arms the gesture listener after the context suspends again', async () => {
    const { ctx, engine } = engineHarness();
    window.dispatchEvent(new Event('pointerdown'));
    await flush();
    expect(ctx.state).toBe('running');

    ctx._setState('suspended');                        // tab hidden
    window.dispatchEvent(new Event('pointerdown'));
    await flush();
    expect(ctx.state).toBe('running');
    engine.dispose();
  });

  it('warns again for a play dropped in a new suspension episode', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx, engine } = engineHarness();
    const sound = await engine.load('/a.wav');
    engine.play(sound);                                // locked: warns once
    expect(warn).toHaveBeenCalledTimes(1);
    await engine.unlock();
    ctx._setState('suspended');
    engine.play(sound);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('drops entries that came due while suspended, and keeps the later ones', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const stale = engine.play(sound, { when: 100, loop: true });
    const later = engine.play(sound, { when: 5000, loop: true });
    ctx._advance(200);          // the timer is starved; the clock is not
    ctx._setState('suspended');
    ctx._setState('running');
    tick();
    expect(ctx._sources).toHaveLength(0);
    expect(stale.isPlaying()).toBe(false);
    ctx._advance(5000);
    tick();
    expect(ctx._sources).toHaveLength(1);
    expect(later.isPlaying()).toBe(true);
  });

  it('keeps a voice played after the resume but before its running event arrives', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const stale = engine.play(sound, { when: 100, loop: true });
    ctx._advance(200);
    ctx._setState('suspended');
    // Resumed: the state reads running and the clock moves on before the statechange is delivered.
    (ctx as { state: string }).state = 'running';
    ctx._advance(10);
    const fresh = engine.play(sound, { loop: true });
    ctx._advance(3);
    (ctx as { state: string }).state = 'suspended';
    ctx._setState('running');
    tick();
    await Promise.resolve();
    expect(fresh.isPlaying()).toBe(true);
    expect(stale.isPlaying()).toBe(false);
    expect(ctx._sources).toHaveLength(1);
  });

  it('stops listening to the context once disposed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx, engine } = engineHarness();
    await engine.unlock();
    engine.dispose();
    ctx._setState('suspended');
    window.dispatchEvent(new Event('pointerdown'));
    await flush();
    expect(ctx.state).toBe('suspended');
    warn.mockRestore();
  });
});

describe('createAudioEngine scheduler following the context', () => {
  const settle = (): Promise<void> => Promise.resolve();

  it('holds a callback inside the lookahead while suspended, and fires it once on resume with its own when', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    ctx._advance(40);
    ctx._setState('suspended');
    const fire = vi.fn();
    engine.schedule(engine.now() + 30, fire);
    await settle();
    tick();
    expect(fire).not.toHaveBeenCalled();
    ctx._setState('running');
    tick();
    await settle();
    tick();
    expect(fire).toHaveBeenCalledTimes(1);
    expect(fire).toHaveBeenCalledWith(70);
    engine.dispose();
  });

  it('holds a callback booked before the first unlock until the context runs', async () => {
    const { engine, tick } = engineHarness();
    const fire = vi.fn();
    engine.schedule(0, fire);
    await settle();
    tick();
    expect(fire).not.toHaveBeenCalled();
    await engine.unlock();
    tick();
    expect(fire).toHaveBeenCalledTimes(1);
    expect(fire).toHaveBeenCalledWith(0);
    engine.dispose();
  });

  it('runs the first pass after a resume at once, not one interval later', async () => {
    const delays: number[] = [];
    const ctx = createFakeAudioContext();
    const engine = createAudioEngine({
      context: ctx as never,
      setTimer: (_cb, ms) => { delays.push(ms); return delays.length; },
      clearTimer: () => {},
    });
    expect(delays).toEqual([]);
    await engine.unlock();
    expect(delays).toEqual([0]);
    engine.dispose();
  });

  it('drops everything queued when the context closes: callbacks, and voices with one onDrop each', async () => {
    const { ctx, engine, tick } = engineHarness();
    await engine.unlock();
    const sound = await engine.load('/a.wav');
    const fire = vi.fn();
    engine.schedule(60_000, fire);
    const onDrop = vi.fn();
    engine.play(sound, { when: 60_000, onDrop });
    ctx._setState('closed');
    await flush();
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onDrop).toHaveBeenCalledWith('stopped');
    const later = vi.fn();
    engine.schedule(70_000, later);
    ctx._advance(80_000);
    tick();
    expect(fire).not.toHaveBeenCalled();
    expect(later).not.toHaveBeenCalled();
    expect(ctx._sources).toHaveLength(0);
    engine.dispose();
    expect(onDrop).toHaveBeenCalledTimes(1);
  });
});
