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
   *  its notes still held at that step sound from there for the rest of the bar. */
  onBar?: (state: ScoreState, when: number) => void;
}

/** A running generative score. See `createScore`. */
export interface Score {
  /** Start from bar 0 at engine time `when`, default now. No-op while playing. */
  start(when?: number): void;
  /** Book nothing further, and release every voice the score started. */
  stop(): void;
  isPlaying(): boolean;
  /** The mood last set, which the next bar will take. */
  mood(): ScoreMood;
  /** Takes effect at the next bar line. */
  setMood(mood: ScoreMood): void;
  /** The bar most recently booked. */
  state(): ScoreState;
}

// A copy, so a caller editing its own object later can't skip `checkScoreMood` or rewrite bars already reported.
/** A bar's `events` as booked from step `from`: one begun earlier and still held there moves to `from` with what
 *  is left of its length, and one already over stays skipped. */
const resumedAt = (events: readonly PatternNote[], from: number): PatternNote[] => events.flatMap((e) => {
  if (Math.floor(e.step) >= from) return [e];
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
  let target = copyMood(initial);

  const stateAt = (bar: number, before: ScoreState | null): ScoreState => {
    const cue = readScoreCue(target);
    return {
      bar,
      cueBar: before && before.cue.name === cue.name ? before.cueBar + bar - before.bar : 0,
      mood: target,
      cue,
      params: resolveScoreMood(target),
    };
  };
  const eventsOf = (state: ScoreState) => scoreBar(state.params, state.bar, barOpts, state.cueBar);

  let current = stateAt(0, null);
  /** The bar last reported in this run, -1 before its first. */
  let reported = -1;
  /** Book `state`'s bar from step `from` on: a note begun before it and held past it sounds from there. */
  const write = (state: ScoreState, from = 0): void => {
    player.setTempo(state.params.tempo);
    player.setEvents(from > 0 ? resumedAt(eventsOf(state), from) : eventsOf(state), SCORE_BAR_STEPS);
  };

  const player = createPatternPlayer(engine, {
    tempo: current.params.tempo,
    length: SCORE_BAR_STEPS,
    events: eventsOf(current),
    // Before the step's events, so the first step booked in a bar plays that bar, whichever step a stall left it on.
    beforeStep(_step, when, count) {
      // From the count, not the step: a stall can skip a bar's first or last steps, or whole bars.
      const bar = Math.floor(count / SCORE_BAR_STEPS);
      if (bar <= reported) return;
      const step = count % SCORE_BAR_STEPS;
      // `start` wrote bar 0, which a stall may have skipped whole, from the mood then.
      const changed = bar !== current.bar || current.mood !== target;
      if (changed) current = stateAt(bar, current);
      // A bar first reached past its first step still sounds the notes held over the step it resumed on.
      if (changed || step > 0) write(current, step);
      reported = bar;
      onBar?.(snapshot(current), when);
    },
  });

  return {
    start(when) {
      if (player.isPlaying()) return;
      reported = -1;
      current = stateAt(0, null);
      write(current);
      player.start(when);
    },
    stop: () => player.stop(),
    isPlaying: () => player.isPlaying(),
    mood: () => copyMood(target),
    setMood(mood) {
      checkScoreMood(mood);
      target = copyMood(mood);
    },
    state: () => snapshot(current),
  };
}
