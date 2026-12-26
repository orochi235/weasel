import type { Envelope } from './envelope';
import type { PatternNote } from './patternPlayer';
import { SCORE_LAYERS, SCORE_MODES, type ScoreSettings } from './scoreMood';

/** Steps in a bar of score: sixteenths in 4/4. */
export const SCORE_BAR_STEPS = 16;

/** How `scoreBar` places and routes its notes. */
export interface ScoreBarOptions {
  /** Semitones above C for the tonic. Default 0. */
  tonic?: number;
  /** Default: the engine's first bus. */
  bus?: string;
  /** The level the notes starting on one step add up to at most. Releases still ringing from earlier
   *  steps add to it: up to about 1.4 times for bars written from one set of settings, and up to about 2 times
   *  where a score's mood changes at a bar line, the old bar's releases ringing under the new bar's onsets (a held
   *  chord's long release under a plucked bar's full layers). `scoreBar.test.ts` sweeps moods for both figures.
   *  Default 0.5. */
  gain?: number;
  /** Chooses the order an ostinato takes a chord's tones in. Default: rising. */
  seed?: number;
}

/** Scale degrees a progression takes its roots from, a chord at a time. */
const PROGRESSION = [0, 5, 3, 4];

/**
 * The chord a score plays, as MIDI notes, root first. `chord` counts chords
 * since the score began; a cluster stays on the tonic, and the other harmonies
 * walk a four-chord progression whose roots are in the mode. The mode gives a
 * triad its tones too, opened by `spread`; a quartal chord (root, fifth,
 * octave, and the fourth above it) and a cluster (root, minor second,
 * tritone) stack fixed intervals above the root, which can leave the mode, and
 * take no `spread`.
 */
export function scoreChord(params: ScoreSettings, chord: number, tonic = 0): number[] {
  const scale = SCORE_MODES[params.mode];
  const tone = (degree: number): number =>
    params.register + tonic + scale[degree % 7] + 12 * Math.floor(degree / 7);
  if (params.harmony === 'cluster') {
    const root = tone(0);
    return [root, root + 1, root + 6];
  }
  const degree = PROGRESSION[chord % PROGRESSION.length];
  const root = tone(degree);
  if (params.harmony === 'quartal') return [root, root + 7, root + 12, root + 17];
  if (params.spread < 2) return [root, tone(degree + 2), tone(degree + 4)];
  const open = [root, tone(degree + 4), tone(degree + 2) + 12];
  // The fourth above the root, two octaves up: on a Lydian tonic, the raised
  // fourth the mode is heard by.
  if (params.spread >= 3) open.push(tone(degree + 3) + 24);
  return open;
}

/** The order an ostinato takes `count` chord tones in. */
function figure(count: number, seed: number | undefined): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  if (seed === undefined) return order;
  let state = (seed >>> 0) || 1;
  for (let i = count - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const PLUCK: Envelope = { attack: 5, decay: 140, sustain: 0.2, release: 80 };

/**
 * One bar of score as pattern events, for a player `SCORE_BAR_STEPS` long.
 * `bar` counts bars since the score began, and picks the chord by the harmonic
 * rhythm. `built` counts the bars a pulsed score's layers have been building
 * over, one more every two bars; it defaults to `bar`, and a score restarts it
 * when its cue changes. The same arguments always write the same bar.
 *
 * With no pulse, the bar is its chord held throughout. With one, the layers
 * are an ostinato over the chord's tones, a bass on the root, the ostinato
 * doubled an octave up on the off pulses, and the chord held as a pad.
 */
export function scoreBar(
  params: ScoreSettings, bar: number, opts: ScoreBarOptions = {}, built = bar,
): PatternNote[] {
  const gain = opts.gain ?? 0.5;
  const chord = scoreChord(params, Math.floor(bar / params.harmonicRhythm), opts.tonic);
  const swell: Envelope = { attack: params.attack, release: params.attack };
  const held = params.articulation === 'sustained';
  // Each event gets its own envelope: the events are the caller's to arrange, and an edit to one must reach no other.
  const note = (step: number, length: number, midi: number, level: number, envelope: Envelope): PatternNote => ({
    step, length, pitch: { midi }, gain: gain * level, envelope: { ...envelope },
    wave: held ? 'sine' : 'triangle',
    ...(opts.bus === undefined ? {} : { bus: opts.bus }),
  });
  const pad = (level: number, envelope: Envelope): PatternNote[] =>
    chord.map((midi) => note(0, SCORE_BAR_STEPS, midi, level / chord.length, envelope));

  if (params.density === 0) return pad(1, swell);

  const layers = Math.min(params.layers, 1 + Math.floor(built / 2));
  const every = 4 / params.density;
  const order = figure(chord.length, opts.seed);
  const envelope = held ? swell : { ...PLUCK, attack: params.attack };
  const events: PatternNote[] = [];
  for (let pulse = 0; pulse * every < SCORE_BAR_STEPS; pulse++) {
    const midi = chord[order[pulse % order.length]];
    events.push(note(pulse * every, every, midi, 0.4, envelope));
    if (layers >= 3 && pulse % 2 === 1) events.push(note(pulse * every, every, midi + 12, 0.15, envelope));
  }
  if (layers >= 2) {
    for (const step of [0, 8]) events.push(note(step, 8, chord[0] - 12, 0.3, { attack: 5, release: 120 }));
  }
  if (layers >= SCORE_LAYERS) events.push(...pad(0.15, { attack: 120, release: 200 }));
  return events;
}
