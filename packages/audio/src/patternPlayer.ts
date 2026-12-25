import { createLatest } from '@weasel-js/registry';
import type { AudioEngine } from './createAudioEngine';
import { checkFinite } from './param';
import type { SoundHandle } from './soundCache';
import type { NoiseOptions, NoteOptions, PlayOptions, VoiceHandle } from './types';

/** A synth note on a step. `length` is its gate in steps, default 1.
 *
 *  Any event's `step` may be fractional: it is booked with the step it sits in
 *  and sounds that fraction of a step later, so `2.5` is halfway from step 2 to
 *  step 3. That is swing, a flam, or a hit that drags. */
export interface PatternNote extends Omit<NoteOptions, 'when' | 'duration'> {
  step: number;
  length?: number;
}

/** Noise on a step: a hi-hat, a snare's rattle. `length` is its gate in steps,
 *  default 1. */
export interface PatternNoise extends Omit<NoiseOptions, 'when' | 'duration'> {
  step: number;
  length?: number;
}

/** A buffer played on a step: a drum hit, a sample. */
export interface PatternHit extends Omit<PlayOptions, 'when'> {
  step: number;
  sound: SoundHandle;
}

/** Anything a pattern plays on a step. */
export type PatternEvent = PatternNote | PatternNoise | PatternHit;

/** Options for `createPatternPlayer`. */
export interface PatternPlayerOptions {
  /** Beats per minute. */
  tempo: number;
  /** Steps per beat, a whole number. Default 4, so a step is a sixteenth note in 4/4. */
  stepsPerBeat?: number;
  events?: readonly PatternEvent[];
  /** Steps in one pass, a whole number. Default: through the last event, rounded up to a whole
   *  beat. */
  length?: number;
  /** Default true. */
  loop?: boolean;
  /** Cents added to every event's own `detune`: a number, or a function of
   *  the event's `step`, for a pattern that drifts in pitch as it plays. A
   *  function is asked as each event is booked. Default 0. */
  detune?: PatternDetune;
  /** Called as each step is booked — up to a lookahead ahead of it sounding —
   *  with its index in the pattern, its engine time in ms, and how many steps
   *  since `start` it is, counting any a stall skipped. */
  onStep?: (step: number, when: number, count: number) => void;
  /** Called with `onStep`'s arguments before the step's events are booked, so
   *  events and a tempo set here apply to this step. */
  beforeStep?: (step: number, when: number, count: number) => void;
}

/** See `PatternPlayerOptions.detune`. */
export type PatternDetune = number | ((step: number) => number);

/** A running sequence of steps. See `createPatternPlayer`. */
export interface PatternPlayer {
  /** Start from step 0 at engine time `when`, default now. No-op while playing. */
  start(when?: number): void;
  /** Book nothing further, and release every voice the player started. */
  stop(): void;
  isPlaying(): boolean;
  tempo(): number;
  /** Takes effect from the next step not yet booked, which starts where the last
   *  booked step ends at the length it was booked with. Called from `onStep`,
   *  that is the step after the one reported, which keeps its own length. */
  setTempo(bpm: number): void;
  /** Takes effect from the next step not yet booked. Throws a `RangeError` on a
   *  number that is not finite, keeping the detune it had. */
  setDetune(detune: PatternDetune): void;
  /** Takes effect from the next step not yet booked. Throws a `RangeError` on an
   *  event whose step is not finite, keeping the events it had. */
  setEvents(events: readonly PatternEvent[], length?: number): void;
}

let nextPlayer = 1;

const checkDetune = (detune: PatternDetune): PatternDetune => {
  if (typeof detune === 'number') checkFinite('pattern detune', detune);
  return detune;
};

export const checkSteps = (what: string, n: number): void => {
  if (!Number.isInteger(n) || n < 1) {
    throw new RangeError(`@weasel-js/audio: a pattern's ${what} is a whole number of steps, 1 or more, got ${n}`);
  }
};

/** Steps in one pass of `events` when no length is given: through the last
 *  event, rounded up to a whole beat. Throws a `RangeError` unless `stepsPerBeat`
 *  is a whole number, 1 or more. */
export function patternLength(events: readonly PatternEvent[], stepsPerBeat = 4): number {
  checkSteps('steps per beat', stepsPerBeat);
  checkEventSteps(events);
  let last = -1;
  for (const e of events) last = Math.max(last, Math.floor(e.step));
  return Math.max(1, Math.ceil((last + 1) / stepsPerBeat)) * stepsPerBeat;
}

export const checkTempo = (bpm: number): void => {
  if (!(bpm > 0) || !Number.isFinite(bpm)) {
    throw new RangeError(`@weasel-js/audio: tempo must be a positive number of bpm, got ${bpm}`);
  }
};

/** Throws on an event whose step is not finite. */
export function checkEventSteps(events: readonly PatternEvent[]): void {
  for (const e of events) {
    if (!Number.isFinite(e.step)) throw new RangeError(`@weasel-js/audio: a pattern event's step is finite, not ${e.step}`);
  }
}

/** `events` under the step each starts in. Throws on an event whose step is not finite. */
function eventsByStep(events: readonly PatternEvent[]): Map<number, PatternEvent[]> {
  checkEventSteps(events);
  const byStep = new Map<number, PatternEvent[]>();
  for (const e of events) {
    const step = Math.floor(e.step);
    const list = byStep.get(step);
    if (list) list.push(e);
    else byStep.set(step, [e]);
  }
  return byStep;
}

/** Play every event of the step at `when` into `voices`, less those that have ended, each on its own: the first
 *  that throws is returned, not thrown, so one bad event costs neither the rest of its step nor the step after it.
 *  A detune function is the caller's code and may stop the player: once `live()` says so, nothing more is booked. */
function playStep(
  engine: AudioEngine,
  events: readonly PatternEvent[],
  step: number,
  when: number,
  drift: PatternDetune,
  stepMs: number,
  voices: Set<VoiceHandle>,
  live: () => boolean,
): { err: unknown } | null {
  for (const v of voices) if (!v.isPlaying()) voices.delete(v);
  let failure: { err: unknown } | null = null;
  for (const e of events) {
    try {
      const detune = (e.detune ?? 0) + (typeof drift === 'function' ? drift(e.step) : drift);
      if (!live()) break;
      voices.add(playEvent(engine, e, when + (e.step - step) * stepMs, detune, stepMs));
    } catch (err) {
      failure ??= { err };
    }
  }
  return failure;
}

/** Play one event at `at`, gated for its length in steps of `stepMs`. */
function playEvent(engine: AudioEngine, e: PatternEvent, at: number, detune: number, stepMs: number): VoiceHandle {
  if ('sound' in e) {
    const { step: _s, sound, ...play } = e;
    return engine.play(sound, { ...play, detune, when: at });
  }
  if ('noise' in e) {
    const { step: _s, length: steps = 1, ...noise } = e;
    return engine.playNoise({ ...noise, detune, when: at, duration: steps * stepMs });
  }
  const { step: _s, length: steps = 1, ...note } = e;
  return engine.playNote({ ...note, detune, when: at, duration: steps * stepMs });
}

/** The steps a step fired `behind` ms late slept through: none unless it is more than a step late. */
function missedSteps(behind: number, ms: number): number {
  return behind > ms ? Math.ceil(behind / ms) : 0;
}

/**
 * A step sequencer over `engine`. Each step is one `engine.schedule` booking;
 * when it fires, it books that step's events at the step's exact time and then
 * books the step after it. So nothing is booked further ahead than the
 * scheduler's lookahead, which is what lets a tempo change or new events land
 * on the very next step.
 *
 * A step that fires more than a step late — a stalled timer, a suspended
 * context — skips to the next step still ahead of the clock, keeping phase,
 * rather than playing the missed ones at once.
 */
export function createPatternPlayer(engine: AudioEngine, opts: PatternPlayerOptions): PatternPlayer {
  checkTempo(opts.tempo);
  const stepsPerBeat = opts.stepsPerBeat ?? 4;
  checkSteps('steps per beat', stepsPerBeat);
  const loop = opts.loop ?? true;
  const key = `\u0000pattern:${nextPlayer++}`;

  let bpm = opts.tempo;
  let drift = checkDetune(opts.detune ?? 0);
  let length = 1;
  let byStep = new Map<number, PatternEvent[]>();
  const setEvents = (events: readonly PatternEvent[], len?: number): void => {
    if (len !== undefined) checkSteps('length', len);
    byStep = eventsByStep(events);
    length = len ?? patternLength(events, stepsPerBeat);
  };
  setEvents(opts.events ?? [], opts.length);

  let running = false;
  /** Counts starts, so a step that a stop and start in its `onStep` replaced books nothing. */
  let run = 0;
  /** Steps booked since `start`, not wrapped. */
  let count = 0;
  let nextAt = 0;
  const voices = new Set<VoiceHandle>();

  const stepMs = (): number => 60_000 / bpm / stepsPerBeat;

  // A step a later booking replaced plays nothing: `cancelKey` cannot reach one the scheduler's running pass has taken.
  const bookings = createLatest();
  const book = (): void => {
    const mine = bookings.take();
    engine.schedule(nextAt, (scheduled) => { if (mine()) fire(scheduled); }, key);
  };

  const fire = (scheduled: number): void => {
    if (!running) return;
    const skip = missedSteps(engine.now() - scheduled, stepMs());
    count += skip;
    const when = scheduled + skip * stepMs();
    if (!loop && count >= length) {
      running = false;
      return;
    }
    const asked = count % length;
    const ran = run;
    // Every event is tried, and the next step booked, before the first throw is passed on:
    // otherwise one bad event would silence the rest of its step and every step after it.
    let failure: { err: unknown } | null = null;
    try {
      opts.beforeStep?.(asked, when, count);
    } catch (err) {
      failure = { err };
    }
    // A length set in `beforeStep` applies to this step too.
    if (!loop && count >= length) running = false;
    if (!running || run !== ran) {
      if (failure) throw failure.err;
      return;
    }
    const step = count % length;
    // Read once, after `beforeStep`, whose tempo applies to this step: a tempo set while the events are booked, or
    // in `onStep`, starts with the next step, and this one keeps the length its events were gated by.
    const ms = stepMs();
    const live = (): boolean => running && run === ran;
    const played = playStep(engine, byStep.get(step) ?? [], step, when, drift, ms, voices, live);
    failure ??= played;
    // A detune function that stopped the player, or stopped and started it, ends this step here.
    if (!live()) {
      if (failure) throw failure.err;
      return;
    }
    try {
      opts.onStep?.(step, when, count);
    } finally {
      // Booked even when `onStep` throws, or `isPlaying()` stays true over a silent player.
      if (running && run === ran) {
        count += 1;
        nextAt = when + ms;
        book();
      }
    }
    if (failure) throw failure.err;
  };

  return {
    start(when) {
      if (running) return;
      const at = when ?? engine.now();
      if (!Number.isFinite(at)) throw new RangeError(`@weasel-js/audio: a pattern starts at a finite time, not ${at}`);
      if (engine.disposed()) return;
      running = true;
      run += 1;
      count = 0;
      nextAt = at;
      book();
    },
    stop() {
      // A pass that does not loop stops booking on its own, and may still leave voices sounding.
      if (running) engine.cancelKey(key);
      running = false;
      for (const v of voices) v.release();
      voices.clear();
    },
    // A disposed engine fires nothing it had booked, so a player running on one is silent for good.
    isPlaying: () => running && !engine.disposed(),
    tempo: () => bpm,
    setTempo(next) {
      checkTempo(next);
      // The step already waiting to fire starts where the last one, gated at the old tempo, ends.
      bpm = next;
    },
    setDetune(next) { drift = checkDetune(next); },
    setEvents,
  };
}
