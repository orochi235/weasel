import type { AudioEngine } from './createAudioEngine';
import { checkFinite, checkGain } from './param';
import { createPatternPlayer, type PatternNote } from './patternPlayer';
import { SCORE_BAR_STEPS, scoreBar, type ScoreBarOptions } from './scoreBar';
import {
  checkScoreMood, readScoreCue, resolveScoreMood, type ScoreCueReading, type ScoreMood, type ScoreSettings,
} from './scoreMood';

/** What a score is playing in one bar, and why: the mood it was given, the cue
 *  that mood applies, and the parameters the bar was written from. */
export interface ScoreState {
  /** Bars since `start`. */
  bar: number;
  /** Bars since the cue last changed, which is what a pulsed score's layers
   *  build up from. */
  cueBar: number;
  mood: ScoreMood;
  cue: ScoreCueReading;
  params: ScoreSettings;
}

/** Options for `createScore`. */
export interface ScoreOptions extends ScoreBarOptions {
  mood: ScoreMood;
  /** Called as each bar's first step is booked — up to a lookahead before it
   *  sounds — with what the bar plays and its engine time in ms. A bar whose
   *  first steps a stall skipped is reported at the first step it books, and
   *  its notes still held at that step sound from there for the rest of the bar;
   *  so do the notes of steps a stall skipped inside a bar already reported. */
  onBar?: (state: ScoreState, when: number) => void;
}

/** A running generative score. See `createScore`. */
export interface Score {
  /** Start from bar 0 at engine time `when`, default now. No-op while playing, and on a disposed engine or a closed
   *  context; throws a `RangeError` on a `when` that is not finite. Either way `state()` keeps the last bar booked. */
  start(when?: number): void;
  /** Book nothing further, and release every voice the score started. */
  stop(): void;
  isPlaying(): boolean;
  /** The mood last set, which the next bar not yet booked will take. */
  mood(): ScoreMood;
  /** Takes effect from the first bar not yet booked whose line is still ahead. A bar is settled once booked, up to a
   *  lookahead before it sounds, so a mood set inside that window lands on the bar after. Called in the task that
   *  started the score at now, it lands on bar 1, bar 0 keeping the mood `start` found; after a `start` at a time
   *  still ahead, it can reach bar 0 until that is booked. */
  setMood(mood: ScoreMood): void;
  /** The bar most recently booked. */
  state(): ScoreState;
}

// A copy, so a caller editing its own object later can't skip `checkScoreMood` or rewrite bars already reported.
/** A bar's `events` as booked from step `from`, the steps after `booked` and before `from` having been skipped: one
 *  begun on a skipped step and still held at `from` moves there with what is left of its length, and one already over
 *  stays skipped. One on a step already booked (at or before `booked`) is sounding, and stays where it is, so it is
 *  not doubled; the player books only `from` and later steps anyway. */
const resumedAt = (events: readonly PatternNote[], from: number, booked: number): PatternNote[] => events.flatMap((e) => {
  const step = Math.floor(e.step);
  if (step >= from || step <= booked) return [e];
  const end = e.step + (e.length ?? 1);
  return end > from ? [{ ...e, step: from, length: end - from }] : [];
});

const copyMood = ({ valence, tension, urgency }: ScoreMood): ScoreMood => ({ valence, tension, urgency });

// What `state()` and `onBar` hand out: the score schedules from its own `current`, comparing its `bar` and its
// `mood` by identity, so a caller editing a report must reach none of it.
const snapshot = (state: ScoreState): ScoreState => ({
  bar: state.bar,
  cueBar: state.cueBar,
  mood: copyMood(state.mood),
  cue: { name: state.cue.name, weights: { ...state.cue.weights } },
  params: { ...state.params },
});

/**
 * Music written continuously from a mood rather than chosen from clips. Each
 * bar is `scoreBar` of the mood's `resolveScoreMood`, booked through a pattern
 * player, and a new mood lands on the next bar line with its tempo.
 *
 * These devices work on a listener without asking them, which is what they are
 * for. `state()` and `onBar` name the cue in force and every parameter behind
 * it, so a consumer can show what is being applied as well as play it.
 */
export function createScore(engine: AudioEngine, opts: ScoreOptions): Score {
  const { mood: initial, onBar, ...barOpts } = opts;
  if (barOpts.gain !== undefined) checkGain('score', barOpts.gain);
  checkFinite('score tonic', barOpts.tonic);
  // The route never changes, so one check here does: `bus` throws the 'unknown bus' error a voice would.
  if (barOpts.bus !== undefined) engine.bus(barOpts.bus);
  let target = copyMood(initial);

  const stateAt = (bar: number, before: ScoreState | null, mood: ScoreMood): ScoreState => {
    const cue = readScoreCue(mood);
    return {
      bar,
      cueBar: before && before.cue.name === cue.name ? before.cueBar + bar - before.bar : 0,
      mood,
      cue,
      params: resolveScoreMood(mood),
    };
  };
  const eventsOf = (state: ScoreState) => scoreBar(state.params, state.bar, barOpts, state.cueBar);

  let current = stateAt(0, null, target);
  /** The bar last reported in this run, -1 before its first. */
  let reported = -1;
  /** The count of the step last booked in this run, -1 before its first: a jump past the next is a stall's gap. */
  let lastCount = -1;
  /** Bar 0's line, in engine ms, and the mood it takes: the one `start` found, or one set while the line was ahead. */
  let bar0At = 0;
  let bar0Mood = target;
  /** Book `state`'s bar from step `from` on, the steps after `booked` having been booked already: a note begun on a
   *  skipped step and held past `from` sounds from there. */
  const write = (state: ScoreState, from = 0, booked = -1): void => {
    player.setTempo(state.params.tempo);
    player.setEvents(from > 0 ? resumedAt(eventsOf(state), from, booked) : eventsOf(state), SCORE_BAR_STEPS);
  };

  const player = createPatternPlayer(engine, {
    tempo: current.params.tempo,
    length: SCORE_BAR_STEPS,
    events: eventsOf(current),
    // Before the step's events, so the first step booked in a bar plays that bar, whichever step a stall left it on.
    beforeStep(_step, when, count) {
      const last = lastCount;
      lastCount = count;
      // From the count, not the step: a stall can skip a bar's first or last steps, or whole bars.
      const bar = Math.floor(count / SCORE_BAR_STEPS);
      const step = count % SCORE_BAR_STEPS;
      if (bar <= reported) {
        // A stall inside a bar already reported: its bar and mood are settled, but notes begun on the steps it
        // skipped and still held sound from the step resumed on.
        if (count > last + 1) write(current, step, last % SCORE_BAR_STEPS);
        return;
      }
      // Bar 0 takes the mood `start` found, unless one was set while its line was still ahead; a later bar takes the
      // mood last set. A stall that skipped bar 0 whole resumes on a later bar, which takes the mood last set.
      const mood = bar === 0 ? bar0Mood : target;
      const changed = bar !== current.bar || current.mood !== mood;
      if (changed) current = stateAt(bar, current, mood);
      // A bar first reached past its first step: every earlier step of it was missed.
      if (changed || step > 0) write(current, step);
      reported = bar;
      onBar?.(snapshot(current), when);
    },
  });

  return {
    start(when) {
      if (player.isPlaying()) return;
      // The player first, so a start it refuses (a time that is not finite throws; a disposed engine or a closed
      // context does nothing) leaves the last bar booked in `state()`. It books its first step through
      // `engine.schedule`, which never fires inside this call, so `beforeStep` still sees the state written below.
      player.start(when);
      if (!player.isPlaying()) return;
      reported = -1;
      lastCount = -1;
      bar0At = when ?? engine.now();
      bar0Mood = target;
      current = stateAt(0, null, target);
      write(current);
    },
    stop: () => player.stop(),
    isPlaying: () => player.isPlaying(),
    mood: () => copyMood(target),
    setMood(mood) {
      checkScoreMood(mood);
      target = copyMood(mood);
      // Bar 0 is reachable only while it is not booked and its line is still ahead (a `start` at a later time).
      if (player.isPlaying() && reported < 0 && bar0At > engine.now()) bar0Mood = target;
    },
    state: () => snapshot(current),
  };
}
