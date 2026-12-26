import { createAnalyserTap, type AnalyserTap, type AnalyserTapOptions } from './analyser';
import { resolveTimers, type Timers } from './audioTime';
import { checkBusNames, createBusGraph, type BusHandle } from './buses';
import { createAudioGraph, disposeNow } from './graph/createAudioGraph';
import type { AudioGraph, AudioGraphOptions } from './graph/types';
import { runEach } from './graph/wrapper';
import type { Slots, Starter } from './liveVoice';
import { checkSpan } from './param';
import { createResumeWatch } from './resumeWatch';
import { checkSchedulerTiming, createScheduler } from './scheduler';
import { createSoundCache, type SoundCache, type SoundHandle } from './soundCache';
import { checkListener, copyPoint, copySpatialOptions, type SpatialOptions, type SpatialPoint } from './spatialize';
import { createStreamStarters, restream } from './streamStarter';
import { createSynthStarters } from './synthStarters';
import { createWorkletVoices } from './worklet/workletVoices';
import { createTickTimer } from './tickTimer';
import type {
  AudioEngineOptions, NoiseOptions, NoteOptions, PlayOptions, StreamOptions, StreamUrlOptions, VoiceHandle,
} from './types';
import { createChainPool } from './voiceChains';
import { createDropWarnings, type DropWarnings } from './voiceDrops';
import { checkSteal, checkVoiceLimit, createVoicePool } from './voicePool';
import { createVoices, type Voices } from './voices';
import { soundingNow } from './voiceSlots';

/** A sound engine: named mix buses, a per-bus voice pool, lookahead
 *  scheduling and 2D or 3D spatialization over one `AudioContext`. Times are engine
 *  ms (`now()`). */
export interface AudioEngine {
  /** The engine's `AudioContext` — the one passed as `options.context`, or the
   *  one the engine created. Use it for `createBuffer`, for analysis, or for a
   *  node graph of your own alongside the engine's.
   *
   *  `dispose()` closes a context the engine created; a context you passed in
   *  is left open, because it is yours to close. Once the context is closed the
   *  engine plays nothing more: a play is dropped (`onDrop('locked')`, as
   *  before an unlock, or `'disposed'` after `dispose()`), `schedule` drops its
   *  callback, and each method's own doc says what it does. The reference stays valid either way — read `state()`
   *  rather than assuming. */
  readonly context: AudioContext;
  state(): AudioContextState;
  unlock(): Promise<void>;
  /** Engine time in ms. */
  now(): number;
  /** Rejects once the engine is disposed, as do `loadAll` and `decode`; `register` throws. */
  load(url: string): Promise<SoundHandle>;
  loadAll(urls: Record<string, string>): Promise<Record<string, SoundHandle>>;
  decode(bytes: ArrayBuffer): Promise<SoundHandle>;
  /** Play a buffer the consumer already holds — a synth, an offline render, a
   *  recording. `load` and `decode` both assume encoded bytes. */
  register(buffer: AudioBuffer): SoundHandle;
  /** Let go of a sound's buffer: see `SoundCache.free`. `dispose()` frees every one. */
  free(sound: SoundHandle): void;
  play(sound: SoundHandle, opts?: PlayOptions): VoiceHandle;
  /** Play a synthesized note: an oscillator with harmonic partials, or summed
   *  sines at any ratios, under an ADSR envelope and an optional filter. It is a voice like any other — same handle, same bus pool
   *  and stealing, same `cancelKey`. */
  playNote(note: NoteOptions): VoiceHandle;
  /** Play noise — white, pink or brown, from a looping buffer made once per
   *  context — under an envelope and an optional filter with its own cutoff
   *  envelope. A voice like `playNote`'s in every other respect. */
  playNoise(noise: NoiseOptions): VoiceHandle;
  /** Stream long audio — music, ambience — from a media element or a URL
   *  through a `MediaElementAudioSourceNode`, instead of decoding it whole. It
   *  is a voice on a bus like any other, with the exceptions `StreamOptions`
   *  lists. An element has one playhead, so streaming one that is already
   *  streaming stops the earlier voice once the new one starts. `crossOrigin`
   *  goes only with a URL: an element of your own needs it set before its `src`. */
  stream(media: HTMLMediaElement, opts?: StreamOptions): VoiceHandle;
  stream(url: string, opts?: StreamUrlOptions): VoiceHandle;
  stream(media: HTMLMediaElement | string, opts?: StreamOptions): VoiceHandle;
  /** Book a callback against the audio clock through the engine's lookahead
   *  scheduler; it receives its own `when` to hand on to `play` or `playNote`.
   *  `cancelKey(key)` cancels it. One that came due during a suspension, or before the first unlock, fires
   *  late on resume, with its original `when`, so compare against `now()`. On a closed context it is dropped. */
  schedule(when: number, fire: (when: number) => void, key?: string): void;
  /** Stop every voice played with this `cancelKey`, and cancel every callback `schedule`d under it. */
  cancelKey(key: string): void;
  /** Stop every voice. */
  stopAll(): void;
  bus(name: string): BusHandle;
  /** The configured bus names, in order. The first is `play()`'s default. */
  busNames(): string[];
  /** Voices currently sounding, on one bus or on all of them. A voice booked
   *  for a future `when` is not counted until it starts. */
  activeVoices(bus?: string): number;
  /** A live tap on `busName` (default: the master). Throws once the engine is disposed. */
  analyser(busName?: string, opts?: AnalyserTapOptions): AnalyserTap;
  /** A graph feeding `bus`'s input (default: the first bus). Disposed with the engine. */
  graph(bus?: string): AudioGraph;
  /** Throws a `RangeError` on a point or option that is not finite. */
  setListener(p: SpatialPoint, opts?: SpatialOptions): void;
  /** True once `dispose()` has run: nothing booked on the engine will fire. */
  disposed(): boolean;
  dispose(): void;
}

/** How `play` makes its node: a fresh buffer source per voice. */
function bufferStarter(
  ctx: BaseAudioContext, sounds: SoundCache, freed: WeakSet<SoundHandle>, warn: DropWarnings, sound: SoundHandle, loop: boolean,
): Starter {
  return {
    ready() {
      // A misspelled `loadAll` key hands over `undefined`.
      if (sound != null && sounds.buffer(sound)) return true;
      if (sound != null && freed.has(sound)) warn.freedSound(sound.id);
      else warn.unknownSound(String(sound?.id ?? sound));
      return false;
    },
    start(voice, when) {
      // A fresh source per play: AudioBufferSourceNode is single-use by
      // specification and cannot be restarted once stopped.
      const source = ctx.createBufferSource();
      source.buffer = sounds.buffer(sound)!;
      source.loop = loop;
      const startsAt = Math.max(when, ctx.currentTime * 1000);
      const length = source.buffer.duration * 1000;
      // The effective rate last applied: a call that leaves it as it was (a control reapplying its setting, or a rate
      // and a detune that cancel) changes no timing, so it keeps the known end.
      let applied = Number.NaN;
      voice.retune = () => {
        source.playbackRate.value = voice.rate;
        source.detune.value = voice.detune;
        if (loop) return;
        const effective = voice.rate * 2 ** (voice.detune / 1200);
        if (effective === applied) return;
        applied = effective;
        // Retuned before it starts (or as it starts), it plays out at the new rate; retuned partway, it ends at
        // neither rate's time.
        voice.ends = ctx.currentTime * 1000 <= startsAt ? startsAt + length / effective : Infinity;
      };
      voice.retune();
      // Still live when this runs, so the voice still holds its chain.
      source.connect(voice.out!.input!);
      source.start(when / 1000);
      return source;
    },
  };
}

/** One voice pool per bus, not one global pool: the limit is per bus, and a
 *  shared pool lets a burst of one-shots on `sfx` steal the music bed. */
function busSlots(busNames: string[], opts: AudioEngineOptions, clock: () => number) {
  const slotsByBus = new Map<string, Slots>();
  const limit = opts.voiceLimit ?? 32;
  for (const name of busNames) {
    slotsByBus.set(name, {
      pool: createVoicePool({ limit, steal: opts.steal }),
      limit,
      steal: opts.steal ?? 'oldest',
      clock,
      byToken: new Map(),
      planning: false,
      dirty: false,
    });
  }
  const requireSlots = (bus: string): Slots => {
    const s = slotsByBus.get(bus);
    if (!s) throw new Error(`@weasel-js/audio: unknown bus "${bus}"`);
    return s;
  };
  const active = (bus?: string): number => {
    if (bus !== undefined) return soundingNow(requireSlots(bus));
    let total = 0;
    for (const s of slotsByBus.values()) total += soundingNow(s);
    return total;
  };
  return { requireSlots, active };
}

/** How synth voices are made: in the voice worklet once it has loaded, when
 *  `synthVoices` asks for it, and on nodes otherwise. */
function engineSynth(
  ctx: BaseAudioContext,
  opts: AudioEngineOptions,
  busInput: (bus: string) => AudioNode,
  slots: (bus: string) => Slots,
  voices: Pick<Voices, 'over' | 'kept' | 'fail'>,
  defaultBus: string,
) {
  const random = opts.random ?? Math.random;
  const nodes = createSynthStarters(ctx, random);
  const worklet = opts.synthVoices === 'worklet' ? createWorkletVoices(ctx, {
    busInput, random, slots, steal: opts.steal ?? 'oldest', over: voices.over, kept: voices.kept, fail: voices.fail,
  }) : null;
  // Per bus: a bus whose processor failed plays its synth voices on nodes.
  const pick = (bus: string | undefined) => (worklet?.ready(bus ?? defaultBus) ? worklet : nodes);
  return {
    note: (note: NoteOptions) => pick(note.bus).note(note),
    noise: (noise: NoiseOptions) => pick(noise.bus).noise(noise),
    loaded: worklet?.loaded,
    closed: () => worklet?.closed(),
    dispose: () => worklet?.dispose(),
  };
}

/** The graphs `engine.graph` has made and not seen torn down. */
function patchGraphs(ctx: BaseAudioContext, busInput: (bus: string) => AudioNode, opts: AudioGraphOptions) {
  const live = new Set<AudioGraph>();
  return {
    create(bus: string): AudioGraph {
      const g = createAudioGraph(ctx, busInput(bus), opts);
      live.add(g);
      return {
        ...g,
        dispose() {
          // A def's dispose hook is the caller's code: the graph settles past one that throws, and must still leave `live`.
          try {
            g.dispose();
          } finally {
            void g.settled().then(() => live.delete(g));
          }
        },
      };
    },
    /** Tear every graph down now: the engine is closing, so nothing fades. */
    dispose() {
      const all = [...live];
      live.clear();
      runEach(all, disposeNow);
    },
  };
}

/** The marker `resolveTimers` hands back when the options name no timer: the engine's default is a tick timer, made
 *  only after every check has passed. */
const NO_TIMERS: Timers = { setTimer: () => undefined, clearTimer: () => {} };

/** The timer that wakes the scheduler, and the scheduler. */
function engineClock(ctx: BaseAudioContext, opts: AudioEngineOptions, custom: Timers | null) {
  const now = (): number => ctx.currentTime * 1000;
  const tickTimer = custom ? null : createTickTimer();
  const timers: Timers = custom ?? { setTimer: tickTimer!.setTimer, clearTimer: tickTimer!.clearTimer };
  const scheduler = createScheduler({
    now,
    // One-shot, not repeating: the scheduler re-arms at the end of every pass,
    // so an interval would leave the previous one running and double the live
    // timer count per tick.
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    lookahead: opts.lookahead,
    interval: opts.tickInterval, onLate: opts.onLate,
    // `close()` changes the state at once and reports it in a later `statechange`: a flush or pass between the two
    // must not fire on the closed context. What it leaves queued, the resume watch's onClose drops.
    canFire: () => ctx.state !== 'closed',
  });
  // Passes run only while the clock runs (the resume watch starts and stops them): a suspended clock would fire
  // what is inside the lookahead while nothing can sound, and a closed one never moves again.
  if (ctx.state === 'running') scheduler.start();
  return { now, tickTimer, timers, scheduler };
}

/**
 * Create an engine. Browsers start the context suspended: `play()` before it
 * is unlocked drops the voice with a warning. The engine resumes it on the
 * first pointer, key or touch gesture, or call `unlock()` from one. Call
 * `dispose()` when done.
 */
export function createAudioEngine(opts: AudioEngineOptions = {}): AudioEngine {
  // Before anything is made: the tick timer's worker and a context of the engine's own would leak.
  checkSchedulerTiming({ lookahead: opts.lookahead, interval: opts.tickInterval });
  checkSpan('insert fade', opts.insertFadeMs);
  const custom = resolveTimers(opts, NO_TIMERS);
  // A copy: the caller's array is theirs to sort or clear, and every default here is read from it after construction.
  const busNames = [...(opts.buses ?? ['sfx', 'music', 'ui'])];
  checkBusNames(busNames);
  checkVoiceLimit(opts.voiceLimit ?? 32);
  checkSteal(opts.steal);
  if (opts.synthVoices !== undefined && opts.synthVoices !== 'nodes' && opts.synthVoices !== 'worklet') {
    throw new RangeError(`@weasel-js/audio: synthVoices is 'nodes' or 'worklet', not ${String(opts.synthVoices)}`);
  }
  const ctx = opts.context ?? new AudioContext();
  // A context the engine made is a context the engine closes; a consumer's is
  // theirs to keep.
  const ownsContext = opts.context === undefined;
  const sounds = createSoundCache(ctx, opts.fetchFn);
  // Handles `free` let go of, so a play of one is not blamed on another engine.
  const freed = new WeakSet<SoundHandle>();
  const { requireSlots, active } = busSlots(busNames, opts, () => ctx.currentTime * 1000);
  const { now, tickTimer, timers, scheduler } = engineClock(ctx, opts, custom === NO_TIMERS ? null : custom);
  const graph = createBusGraph(ctx, busNames, { ...timers, fadeMs: opts.insertFadeMs });

  let listener: SpatialPoint = { x: 0, y: 0 };
  let spatialOpts: SpatialOptions = {};
  let disposed = false;
  const taps = new Set<AnalyserTap>();
  const checkLive = (): void => {
    if (disposed) throw new Error('@weasel-js/audio: engine is disposed');
  };
  const chains = createChainPool(ctx, (opts.voiceLimit ?? 32) * busNames.length);
  const warn = createDropWarnings();
  const watch = createResumeWatch(ctx, {
    now,
    unlock: () => engine.unlock(),
    onRun: () => scheduler.start({ promptly: true }),
    onSuspend: () => {
      // The queue is kept: what came due meanwhile fires late on resume, with its own `when`.
      scheduler.stop();
      warn.rearmLocked();
    },
    onClose: () => {
      // For good: the voices waiting in the queue are dropped before it is emptied, so each hears its onDrop, and the
      // rest end now, since no source's end can arrive from a closed clock.
      voices.close();
      scheduler.stop();
      scheduler.clear();
      synth.closed();
    },
  });
  const voices = createVoices({
    ctx, scheduler, chains, requireSlots, warn,
    busInput: graph.input,
    defaultBus: busNames[0],
    staleFloor: watch.staleFloor,
    disposed: () => disposed,
    listener: () => ({ at: listener, opts: spatialOpts }),
  });
  const synth = engineSynth(ctx, opts, graph.input, requireSlots, voices, busNames[0]);
  const streams = createStreamStarters(ctx, timers);
  const patches = patchGraphs(ctx, graph.input, { ...timers, fadeMs: opts.insertFadeMs });

  const engine: AudioEngine = {
    context: ctx,
    state: () => ctx.state,
    async unlock() {
      if (disposed || !(await resumeUnlessDisposed(ctx, () => disposed))) return;
      await synth.loaded;
    },
    now,
    load: async (url) => { checkLive(); return sounds.load(url); },
    loadAll: async (urls) => { checkLive(); return sounds.loadAll(urls); },
    decode: async (bytes) => { checkLive(); return sounds.decode(bytes); },
    register: (buffer) => { checkLive(); return sounds.register(buffer); },
    free(sound) {
      // Only a handle this cache holds: another engine's sound is still unknown here, not freed.
      if (sound != null && sounds.buffer(sound)) freed.add(sound);
      sounds.free(sound);
    },
    play: (sound, playOpts = {}) =>
      voices.launch(playOpts, bufferStarter(ctx, sounds, freed, warn, sound, playOpts.loop ?? false)),
    playNote: (note) => voices.launch(note, synth.note(note)),
    playNoise: (noise) => voices.launch(noise, synth.noise(noise)),
    stream: (media: HTMLMediaElement | string, streamOpts: StreamUrlOptions = {}) =>
      restream(streams, voices.launch, media, streamOpts),
    schedule(when, fire, key) {
      // A closed clock never reaches `when`: kept, the booking would only hold its closure until dispose.
      if (disposed || ctx.state === 'closed') return;
      scheduler.schedule(when, fire, key);
    },
    cancelKey(key) {
      scheduler.cancelKey(key);
      voices.cancelKey(key);
    },
    stopAll: () => voices.stopAll('stopped'),
    bus: graph.bus,
    busNames: graph.names,
    activeVoices: active,
    analyser(busName, tapOpts) {
      checkLive();
      // Every tap is one more live FFT, tracked so `dispose()` detaches it; a
      // consumer calling this per frame still wants to keep one tap rather than mint one.
      const tap = createAnalyserTap(ctx, busName === undefined ? graph.master : graph.node(busName), tapOpts);
      taps.add(tap);
      return {
        ...tap,
        dispose() {
          taps.delete(tap);
          tap.dispose();
        },
      };
    },
    graph(bus) {
      checkLive();
      return patches.create(bus ?? busNames[0]);
    },
    setListener(p, o) {
      checkListener(p, o);
      // Copies: the caller's objects may change before the next call, and voices respatialized then must not see it.
      listener = copyPoint(p);
      if (o) spatialOpts = copySpatialOptions(o);
      voices.respatialize();
    },
    disposed: () => disposed,
    dispose() {
      if (disposed) return;
      disposed = true;
      runEach([
        () => voices.stopAll('disposed'),
        () => chains.clear(),
        () => { scheduler.stop(); scheduler.clear(); },
        () => tickTimer?.dispose(),
        () => { for (const tap of [...taps]) tap.dispose(); taps.clear(); },
        () => watch.dispose(),
        () => synth.dispose(),
        () => patches.dispose(),
        () => sounds.clear(),
        () => graph.dispose(),
        () => graph.master.disconnect(),
        () => { if (ownsContext) void ctx.close().catch(() => undefined); },
      ], (step) => step());
    },
  };

  return engine;
}

/** Whether `ctx` is resumed, or false when a dispose closed it while the resume was in flight. */
async function resumeUnlessDisposed(ctx: AudioContext, disposed: () => boolean): Promise<boolean> {
  try {
    if (ctx.state !== 'running') await ctx.resume();
    return true;
  } catch (error) {
    if (disposed()) return false;
    throw error;
  }
}
