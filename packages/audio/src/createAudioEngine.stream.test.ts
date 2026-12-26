import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from './createAudioEngine';
import {
  createFakeAudioContext, createFakeMediaElement,
  type FakeGain, type FakeMediaElement, type FakeMediaSource, type FakeNode, type FakePanner,
} from './testing/fakeAudioContext';
import { allPaths } from './testing/graphWalk';
import { createStreamStarters } from './streamStarter';
import type { PlayOptions } from './types';

async function harness(over: Record<string, unknown> = {}) {
  const ctx = createFakeAudioContext();
  const sources: FakeMediaSource[] = [];
  const create = ctx.createMediaElementSource.bind(ctx);
  ctx.createMediaElementSource = (el) => {
    const s = create(el);
    sources.push(s);
    return s;
  };
  const timers = new Map<number, () => void>();
  let id = 0;
  const engine = createAudioEngine({
    context: ctx as never,
    setTimer: (cb: () => void) => { id += 1; timers.set(id, cb); return id; },
    clearTimer: (h: unknown) => { timers.delete(h as number); },
    ...over,
  });
  await engine.unlock();
  /** One round of every pending timer: a scheduler pass, plus any fade. */
  const tick = (): void => {
    const due = [...timers.values()];
    timers.clear();
    for (const f of due) f();
  };
  return { ctx, engine, sources, tick };
}

const flush = () => new Promise<void>((r) => { setTimeout(r, 0); });

function chainOf(source: FakeNode) {
  const panner = source.connectedTo[0] as FakePanner;
  const gain = panner.connectedTo[0] as FakeGain;
  return { panner, gain, bus: gain.connectedTo[0] };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('engine.stream', () => {
  it('routes an element through a media source, a voice chain and the bus input', async () => {
    const { engine, sources, tick } = await harness();
    const el = createFakeMediaElement('/theme.ogg');
    const voice = engine.stream(el as never, { bus: 'music', gain: 0.5 });
    tick();
    expect(sources).toHaveLength(1);
    expect(chainOf(sources[0]).gain.gain.value).toBe(0.5);
    expect(el.paused).toBe(false);
    expect(voice.isPlaying()).toBe(true);
    expect(engine.activeVoices('music')).toBe(1);
  });

  it('connects to the bus input, ahead of its inserts', async () => {
    const { ctx, engine, sources, tick } = await harness();
    engine.stream(createFakeMediaElement() as never, { bus: 'music' });
    tick();
    // input → (empty insert chain's link) → fader → master → destination.
    const routes = allPaths(chainOf(sources[0]).bus, ctx.destination);
    expect(routes.map((r) => r.length)).toEqual([5]);
  });

  it('refuses crossOrigin with an element of its own, leaving its earlier stream playing', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const first = engine.stream(el as never);
    tick();
    const opts = { crossOrigin: 'anonymous' } as const;
    // @ts-expect-error crossOrigin goes only with a URL.
    expect(() => engine.stream(el as unknown as HTMLMediaElement, opts)).toThrow(/crossOrigin before its src/);
    tick();
    await flush();
    expect([first.isPlaying(), el.paused, el.crossOrigin]).toEqual([true, false, null]);
    expect(engine.activeVoices()).toBe(1);
  });

  it('starts at the offset and loop it was called with, whatever the caller does to its options after', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const opts = { offset: 1500, loop: true };
    engine.stream(el as never, opts);
    opts.offset = -1;
    opts.loop = false;
    tick();
    expect([el.currentTime, el.loop]).toEqual([1.5, true]);
  });

  it('opens a URL as a new media element', async () => {
    const made: FakeMediaElement[] = [];
    vi.stubGlobal('Audio', function Audio() {
      const el = createFakeMediaElement();
      made.push(el);
      return el;
    });
    const { engine, tick } = await harness();
    engine.stream('/long.mp3', { crossOrigin: 'anonymous' });
    tick();
    expect(made.map((e) => [e.src, e.crossOrigin, e.paused])).toEqual([['/long.mp3', 'anonymous', false]]);
  });

  it('opens no media element for a URL whose play is refused or dropped', async () => {
    const made = vi.fn(() => createFakeMediaElement());
    vi.stubGlobal('Audio', function Audio() { return made(); });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx, engine } = await harness();
    expect(() => engine.stream('/long.mp3', { gain: Number.NaN })).toThrow(RangeError);
    await ctx.suspend();
    expect(engine.stream('/long.mp3').isPlaying()).toBe(false);
    engine.dispose();
    expect(engine.stream('/long.mp3').isPlaying()).toBe(false);
    expect(made).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('reuses the one source node an element can have, stopping the earlier voice', async () => {
    const { engine, sources, tick } = await harness();
    const el = createFakeMediaElement();
    const first = engine.stream(el as never);
    tick();
    const second = engine.stream(el as never);
    tick();
    expect(sources).toHaveLength(1);
    expect(first.isPlaying()).toBe(false);
    expect(second.isPlaying()).toBe(true);
    expect(sources[0].connectedTo).toHaveLength(1);
  });

  it('hands the element over without pausing it, so a restream whose play() is refused carries it on', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine, sources, tick } = await harness();
    const el = createFakeMediaElement();
    const firstDone = vi.fn();
    const first = engine.stream(el as never, { onDone: firstDone });
    tick();
    await flush();
    const pause = vi.spyOn(el, 'pause');
    el._rejectPlay = new Error('NotAllowedError');
    const onDone = vi.fn();
    const onDrop = vi.fn();
    const second = engine.stream(el as never, { onDone, onDrop });
    tick();
    await flush();
    expect(pause).not.toHaveBeenCalled();
    expect(el.paused).toBe(false);
    expect(first.isPlaying()).toBe(false);
    expect(firstDone).toHaveBeenCalledTimes(1);
    expect(second.isPlaying()).toBe(true);
    expect(sources[0].connectedTo).toHaveLength(1);
    // It carries on a playback already heard: its end is onDone.
    second.stop();
    await flush();
    expect(el.paused).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('keeps the earlier stream playing when an untyped restream throws on its time', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const first = engine.stream(el as never);
    tick();
    expect(() => engine.stream(el as never, { when: Number.NaN } as never)).toThrow(TypeError);
    tick();
    expect(first.isPlaying()).toBe(true);
    expect(el.paused).toBe(false);
  });

  it('refuses a wider options object carrying a when, for an element and for a URL', async () => {
    const made = vi.fn(() => createFakeMediaElement());
    vi.stubGlobal('Audio', function Audio() { return made(); });
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const first = engine.stream(el as never);
    tick();
    const opts: PlayOptions = { gain: 0.6, when: engine.now() + 2000 };
    // @ts-expect-error a stream cannot be booked against the audio clock.
    expect(() => engine.stream(el as unknown as HTMLMediaElement, opts)).toThrow(/takes no `when`/);
    // @ts-expect-error likewise from a URL.
    expect(() => engine.stream('/long.mp3', opts)).toThrow(/takes no `when`/);
    tick();
    await flush();
    expect([first.isPlaying(), el.paused]).toEqual([true, false]);
    expect(made).not.toHaveBeenCalled();
    expect(engine.activeVoices()).toBe(1);
  });

  it('refuses an offset that is negative or not finite, and keeps the earlier stream playing', async () => {
    const { engine, sources, tick } = await harness();
    const el = createFakeMediaElement();
    const first = engine.stream(el as never);
    tick();
    for (const offset of [Number.NaN, Number.POSITIVE_INFINITY, -1]) {
      expect(() => engine.stream(el as never, { offset })).toThrow(RangeError);
    }
    tick();
    expect(first.isPlaying()).toBe(true);
    expect(sources).toHaveLength(1);
  });

  it('keeps the earlier stream playing when a restream names an unknown bus', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const first = engine.stream(el as never);
    tick();
    expect(() => engine.stream(el as never, { bus: 'musc' })).toThrow(/unknown bus/);
    tick();
    expect(first.isPlaying()).toBe(true);
    expect(el.paused).toBe(false);
  });

  it('keeps the earlier stream playing when a restream is dropped, and stops it with stop()', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx, engine, tick } = await harness();
    const el = createFakeMediaElement();
    const first = engine.stream(el as never);
    tick();
    ctx.state = 'suspended';
    expect(engine.stream(el as never).isPlaying()).toBe(false);
    ctx.state = 'running';
    tick();
    expect(first.isPlaying()).toBe(true);
    const second = engine.stream(el as never);
    tick();
    expect(first.isPlaying()).toBe(false);
    expect(second.isPlaying()).toBe(true);
    expect(el.paused).toBe(false);
    warn.mockRestore();
  });

  it('keeps the earlier stream playing when a restream is stopped before it starts', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const first = engine.stream(el as never);
    tick();
    engine.stream(el as never).stop();
    tick();
    expect(first.isPlaying()).toBe(true);
    expect(el.paused).toBe(false);
  });

  it('streams an element again from a second engine on the same context', async () => {
    const { ctx, engine, sources, tick } = await harness();
    const el = createFakeMediaElement();
    const first = engine.stream(el as never);
    tick();
    engine.dispose();
    const next = createAudioEngine({ context: ctx as never, setTimer: () => 1, clearTimer: () => {} });
    const second = next.stream(el as never);
    await flush();
    expect(sources).toHaveLength(1);
    expect(first.isPlaying()).toBe(false);
    expect(second.isPlaying()).toBe(true);
    expect(el.paused).toBe(false);
    next.dispose();
  });

  it('pauses and unwires on stop', async () => {
    const { engine, sources, tick } = await harness();
    const el = createFakeMediaElement();
    const voice = engine.stream(el as never);
    tick();
    voice.stop();
    expect(el.paused).toBe(true);
    expect(sources[0].connectedTo).toEqual([]);
    expect(voice.isPlaying()).toBe(false);
  });

  it('fades out on the audio clock before pausing', async () => {
    const { ctx, engine, sources, tick } = await harness();
    const el = createFakeMediaElement();
    const onDone = vi.fn();
    const voice = engine.stream(el as never, { onDone });
    tick();
    await flush();
    const { gain } = chainOf(sources[0]);
    voice.stop(200);
    expect(gain.gain.ramps.at(-1)).toEqual({ value: 0, at: 0.2 });
    tick();
    expect(el.paused).toBe(false);
    ctx._advance(200);
    tick();
    expect(el.paused).toBe(true);
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(voice.isPlaying()).toBe(false);
  });

  it('ends when the element does, and calls onDone', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const onDone = vi.fn();
    const voice = engine.stream(el as never, { onDone });
    tick();
    await flush();
    el._fire('ended');
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(voice.isPlaying()).toBe(false);
    expect(el._listenerCount()).toBe(0);
    expect(engine.activeVoices()).toBe(0);
  });

  it('ends when the element is paused outside the engine, freeing its slot', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const onDone = vi.fn();
    const voice = engine.stream(el as never, { onDone });
    tick();
    await flush();
    el.pause();
    el._fire('pause');
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(voice.isPlaying()).toBe(false);
    expect(el._listenerCount()).toBe(0);
    expect(engine.activeVoices()).toBe(0);
  });

  it('keeps a restream playing through the pause event its earlier voice left queued', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    engine.stream(el as never);
    tick();
    const second = engine.stream(el as never);
    tick();
    el._fire('pause');
    await flush();
    expect(second.isPlaying()).toBe(true);
  });

  it('keeps a restream playing through the ended event its earlier voice left queued', async () => {
    const { engine, tick } = await harness();
    for (const opts of [{ offset: 0 }, {}]) {
      const el = createFakeMediaElement();
      engine.stream(el as never);
      tick();
      el._settle('ended');
      // From its start, or played at its end, which seeks it back there: either way still seeking.
      const second = engine.stream(el as never, opts);
      tick();
      el._deliver('ended');
      await flush();
      expect(second.isPlaying()).toBe(true);
      el._fire('seeked');
      el._fire('ended');
      await flush();
      expect(second.isPlaying()).toBe(false);
    }
  });

  it('lets go of an ended stream from the element it played, however it ended', async () => {
    const { ctx, engine, tick } = await harness();
    const { streaming } = createStreamStarters(ctx as never, { setTimer: () => 0, clearTimer: () => {} });
    const ends: ((el: ReturnType<typeof createFakeMediaElement>, voice: { stop(): void }) => void)[] = [
      (_el, voice) => voice.stop(),
      (el) => el._fire('ended'),
      (el) => { el.pause(); el._fire('pause'); },
      () => engine.stopAll(),
    ];
    for (const end of ends) {
      const el = createFakeMediaElement();
      const voice = engine.stream(el as never);
      tick();
      expect(streaming.get(el as never)).toBe(voice);
      end(el, voice);
      await flush();
      expect(streaming.has(el as never)).toBe(false);
    }
    const el = createFakeMediaElement();
    engine.stream(el as never);
    tick();
    const second = engine.stream(el as never);
    tick();
    await flush();
    expect(streaming.get(el as never)).toBe(second);
    engine.dispose();
    await flush();
    expect(streaming.has(el as never)).toBe(false);
  });

  it('reports failed, never onDone, for a stream that could not start, and onDone for one that played', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine, tick } = await harness();
    const run = async (setup: (el: FakeMediaElement) => void, end: (el: FakeMediaElement, v: { stop(): void }) => void,
      begin: boolean) => {
      const el = createFakeMediaElement();
      setup(el);
      const onDone = vi.fn();
      const onDrop = vi.fn();
      const voice = engine.stream(el as never, { onDone, onDrop });
      tick();
      if (begin) await flush();
      end(el, voice);
      await flush();
      expect(voice.isPlaying()).toBe(false);
      return [onDrop.mock.calls.map((c) => c[0]), onDone.mock.calls.length];
    };
    const none = () => {};
    const rejected = (el: FakeMediaElement) => { el._rejectPlay = new Error('NotSupportedError'); };
    expect(await run(rejected, none, false)).toEqual([['failed'], 0]);
    expect(await run(none, (el) => el._fire('error'), false)).toEqual([['failed'], 0]);
    expect(await run(none, (el) => el._fire('error'), true)).toEqual([[], 1]);
    expect(await run(none, (_el, v) => v.stop(), false)).toEqual([['stopped'], 0]);
    expect(await run(none, (el) => { el.pause(); el._fire('pause'); }, false)).toEqual([['stopped'], 0]);
    expect(await run(none, (_el, v) => v.stop(), true)).toEqual([[], 1]);
    warn.mockRestore();
  });

  it("reports onDone for a stream stopped from its element's playing event, before play() resolves", async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    el._holdPlay = true;
    const onDone = vi.fn();
    const onDrop = vi.fn();
    let voice: { stop(): void } | null = null;
    // The caller's listener, added before the stream's own.
    el.addEventListener('playing', () => voice?.stop());
    voice = engine.stream(el as never, { onDone, onDrop });
    tick();
    el._fire('playing');
    await flush();
    expect(onDrop).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(el._listenerCount()).toBe(1);
  });

  it('plays on through a source swap made while its first play() was pending', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine, tick } = await harness();
    const el = createFakeMediaElement('/a.ogg');
    el._holdPlay = true;
    const onDone = vi.fn();
    const onDrop = vi.fn();
    const voice = engine.stream(el as never, { onDone, onDrop });
    tick();
    // The swap: a reset that aborts the pending play(), and a play() of the new source in the same task.
    el.src = '/b.ogg';
    el._settle('emptied');
    void el.play();
    el._deliver('emptied');
    await flush();
    expect(voice.isPlaying()).toBe(true);
    expect(el.paused).toBe(false);
    el._fire('playing');
    await flush();
    voice.stop();
    await flush();
    expect(onDrop).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("reports stopped, not failed, when a reset aborts its pending play() and nothing plays after", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine, tick } = await harness();
    const el = createFakeMediaElement('/a.ogg');
    el._holdPlay = true;
    const onDrop = vi.fn();
    const voice = engine.stream(el as never, { onDrop });
    tick();
    el._settle('emptied');   // the AbortError reaches the stream before the queued emptied event
    await flush();
    expect(voice.isPlaying()).toBe(false);
    expect(onDrop.mock.calls).toEqual([['stopped']]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('stops a stream still buffering at once, with a fade asked for, and reports it dropped', async () => {
    const { ctx, engine, tick } = await harness();
    const el = createFakeMediaElement();
    const onDone = vi.fn();
    const onDrop = vi.fn();
    const voice = engine.stream(el as never, { onDone, onDrop });
    tick();
    // play() was called and has not resolved: no playback yet, whatever the clock says.
    ctx._advance(50);
    voice.stop(2000);
    expect(el.paused).toBe(true);
    await flush();
    ctx._advance(2000);
    tick();
    await flush();
    expect(onDrop.mock.calls).toEqual([['stopped']]);
    expect(onDone).not.toHaveBeenCalled();
    expect(voice.isPlaying()).toBe(false);
  });

  it('ends when its element is reset, ignoring an emptied left queued or followed by a swap that plays on', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement('/a.ogg');
    el._settle('emptied');             // a source change made before the voice started, its event still queued
    const voice = engine.stream(el as never);
    tick();
    await flush();
    el._deliver('emptied');
    await flush();
    expect(voice.isPlaying()).toBe(true);
    // A swap the caller plays on at once.
    el.src = '/b.ogg';
    el._settle('emptied');
    void el.play();
    el._deliver('emptied');
    await flush();
    expect(voice.isPlaying()).toBe(true);
    // A reset with nothing playing after it.
    el.removeAttribute('src');
    el.load();
    await flush();
    expect(voice.isPlaying()).toBe(false);
    expect(el._listenerCount()).toBe(0);
    expect(engine.activeVoices()).toBe(0);
  });

  it('aborts the download of an element it made from a URL once playback ends, and only that element', async () => {
    const made: FakeMediaElement[] = [];
    vi.stubGlobal('Audio', function Audio() {
      const el = createFakeMediaElement();
      made.push(el);
      return el;
    });
    const { engine, tick } = await harness();
    const buffering = engine.stream('/a.mp3');
    tick();
    buffering.stop();
    engine.stream('/b.mp3');
    tick();
    await flush();
    made[1]!._fire('ended');
    await flush();
    expect(made.map((e) => [e.src, e._loads])).toEqual([['', 1], ['', 1]]);
    // Stopped before it started: no element at all.
    engine.stream('/c.mp3').stop();
    tick();
    expect(made).toHaveLength(2);
    // The caller's element keeps its source.
    const own = createFakeMediaElement('/own.ogg');
    engine.stream(own as never).stop();
    tick();
    const later = engine.stream(own as never);
    tick();
    later.stop();
    expect([own.src, own._loads]).toEqual(['/own.ogg', 0]);
  });

  it('holds a fade through a suspension and ends it early only on a close', async () => {
    const { ctx, engine, sources, tick } = await harness();
    const el = createFakeMediaElement();
    const onDone = vi.fn();
    const voice = engine.stream(el as never, { onDone });
    tick();
    await flush();
    voice.stop(500);
    ctx._advance(100);
    tick();
    ctx._setState('suspended');
    tick();
    expect(el.paused).toBe(false);
    ctx._setState('running');
    tick();
    expect(el.paused).toBe(false);
    ctx._advance(400);
    tick();
    expect(el.paused).toBe(true);
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(sources[0].connectedTo).toEqual([]);

    const next = await harness();
    const el2 = createFakeMediaElement();
    const v2 = next.engine.stream(el2 as never);
    next.tick();
    await flush();
    v2.stop(500);
    next.ctx._advance(100);
    await next.ctx.close();
    expect(el2.paused).toBe(true);
  });

  it('leaves no wait behind for a withdrawn steal, and plays on through a suspension', async () => {
    const { ctx, engine, tick } = await harness({
      voiceLimit: 1,
      fetchFn: (async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })) as never,
    });
    const sound = await engine.load('/a.wav');
    const el = createFakeMediaElement();
    const stream = engine.stream(el as never, { bus: 'sfx', loop: true });
    tick();
    await flush();
    const baseline = ctx._listenerCount();
    // Booked inside the lookahead: it takes the slot, cutting the stream at its time, until it is canceled.
    const future = engine.play(sound, { bus: 'sfx', when: engine.now() + 50 });
    tick();
    expect(ctx._listenerCount()).toBeGreaterThan(baseline);
    future.stop();
    expect(ctx._listenerCount()).toBe(baseline);
    ctx._setState('suspended');
    ctx._setState('running');
    ctx._advance(200);
    tick();
    await flush();
    expect([stream.isPlaying(), el.paused]).toEqual([true, false]);
  });

  it('stops with its cancelKey', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const voice = engine.stream(el as never, { cancelKey: 'bed' });
    tick();
    engine.cancelKey('bed');
    expect([voice.isPlaying(), el.paused]).toEqual([false, true]);
  });

  it('loops, seeks and sets the rate on the element', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const voice = engine.stream(el as never, { loop: true, offset: 1500, rate: 1.25 });
    tick();
    expect([el.loop, el.currentTime, el.playbackRate]).toEqual([true, 1.5, 1.25]);
    voice.setRate(0.5);
    expect(el.playbackRate).toBe(0.5);
  });

  it("leaves a rate the caller set on the element alone on setDetune, and still writes setRate's", async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const voice = engine.stream(el as never);
    tick();
    el.playbackRate = 1.5;
    voice.setDetune(100);
    expect(el.playbackRate).toBe(1.5);
    voice.setRate(1);
    expect(el.playbackRate).toBe(1);
  });

  it('clamps the rate to the range every browser lets an element play at', async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    const voice = engine.stream(el as never, { rate: 20 });
    tick();
    expect(el.playbackRate).toBe(16);
    voice.setRate(0.01);
    expect(el.playbackRate).toBe(1 / 16);
  });

  it("leaves an element's own loop alone when the call does not say", async () => {
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    el.loop = true;
    engine.stream(el as never);
    tick();
    expect(el.loop).toBe(true);
    engine.stream(el as never, { loop: false });
    tick();
    expect(el.loop).toBe(false);
  });

  it('tears the voice down and warns when the element refuses to play', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { engine, tick } = await harness();
    const el = createFakeMediaElement();
    el._rejectPlay = new Error('NotSupportedError');
    const voice = engine.stream(el as never);
    tick();
    await flush();
    expect(voice.isPlaying()).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/NotSupportedError/));
    warn.mockRestore();
  });

  it('drops a stream before unlock, like any voice', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ctx = createFakeAudioContext();
    const engine = createAudioEngine({ context: ctx as never, setTimer: () => 1, clearTimer: () => {} });
    const el = createFakeMediaElement();
    expect(engine.stream(el as never).isPlaying()).toBe(false);
    expect(el.paused).toBe(true);
    warn.mockRestore();
  });
});
