import { resolveEnvelope } from './envelope';
import { checkSpan } from './param';
import { checkEventSteps, checkSteps, checkTempo, patternLength, type PatternEvent, type PatternHit } from './patternPlayer';

/** Options for `patternVoicePeaks`. The first four mean what they mean to
 *  `createPatternPlayer`, and should be the values the player is given. */
export interface PatternVoicePeaksOptions {
  tempo: number;
  stepsPerBeat?: number;
  length?: number;
  loop?: boolean;
  /** The bus of an event that names none. Default 'sfx', the engine's first bus when it is built with its default buses; pass the engine's own first bus where it has others. */
  bus?: string;
  /** The engine's `lookahead` in ms. Default 100. Throws a `RangeError` on one that is negative or not finite, as the engine does. */
  lookahead?: number;
  /** How long a buffer hit sounds, in ms, finite and 0 or more. Default: one step for a hit that does not loop. A
   *  `loop: true` hit sounds until something stops it, so it has no default: give the time until it is stopped
   *  (with `cancelKey`, say), not the buffer's length, or the estimate throws. */
  hitMs?: (hit: PatternHit) => number;
}

/**
 * The most voices a pattern holds at once on each bus, to set against the
 * engine's `voiceLimit` before the pattern plays: past the limit, each new
 * event steals a voice that is still ringing.
 *
 * A note or a noise holds its voice through its gate and its envelope's
 * release. With `loop`, what rings past the end of a pass is counted against
 * the start of the next. Throws a `RangeError` on an event that sounds for a time
 * that is not finite: a note or noise whose `length` or release is not, a hit `hitMs` gives one, or a looping hit
 * `hitMs` does not answer for, since it rings until it is stopped.
 *
 * A bus the pattern does not use is absent from the result, so a lookup for it
 * reads `undefined` (`peaks.sfx ?? 0` for a count): the function is not given
 * the engine's bus names to fill in.
 */
export function patternVoicePeaks(
  events: readonly PatternEvent[],
  opts: PatternVoicePeaksOptions,
): Partial<Record<string, number>> {
  checkTempo(opts.tempo);
  const stepsPerBeat = opts.stepsPerBeat ?? 4;
  checkSteps('steps per beat', stepsPerBeat);
  if (opts.length !== undefined) checkSteps('length', opts.length);
  checkEventSteps(events);
  const stepMs = 60_000 / opts.tempo / stepsPerBeat;
  const length = opts.length ?? patternLength(events, stepsPerBeat);
  const passMs = length * stepMs;
  // The engine takes a voice's slot when its booking fires, which is up to a
  // lookahead before the voice sounds.
  checkSpan('lookahead', opts.lookahead);
  const lead = opts.lookahead ?? 100;

  // The player books an event only on a step inside the pass.
  const spans = events.filter((e) => e.step >= 0 && Math.floor(e.step) < length).map((e) => {
    const sounds = e.sound !== undefined
      ? (opts.hitMs?.(e) ?? (e.loop === true ? Infinity : stepMs))
      : (e.length ?? 1) * stepMs + resolveEnvelope(e.envelope).release;
    if (!(sounds >= 0 && sounds < Infinity)) {
      throw new RangeError(`@weasel-js/audio: an event at step ${e.step} sounds for a finite number of ms, 0 or more, not ${sounds}`);
    }
    const at = e.step * stepMs;
    return { bus: e.bus ?? opts.bus ?? 'sfx', from: at - lead, until: at + sounds };
  });
  // Looped, a span a whole pass long or longer holds that many voices at every
  // moment; only its remainder has to be laid against the next pass.
  const held = new Map<string, number>();
  const looped = opts.loop === false ? spans : spans.map((s) => {
    const whole = Math.floor((s.until - s.from) / passMs);
    if (!(whole >= 1)) return s;
    held.set(s.bus, (held.get(s.bus) ?? 0) + whole);
    return { ...s, until: Math.max(s.from, s.until - whole * passMs) };
  });
  const passes = opts.loop === false ? 0 : 1;

  const edges = new Map<string, { at: number; by: number }[]>();
  for (const span of looped) {
    const list = edges.get(span.bus) ?? [];
    edges.set(span.bus, list);
    for (let pass = 0; pass <= passes; pass++) {
      list.push({ at: span.from + pass * passMs, by: 1 }, { at: span.until + pass * passMs, by: -1 });
    }
  }

  const peaks: [string, number][] = [];
  for (const [bus, list] of edges) {
    // A voice ending as another starts has freed its slot.
    list.sort((a, b) => a.at - b.at || a.by - b.by);
    let now = 0;
    let peak = 0;
    for (const edge of list) {
      now += edge.by;
      peak = Math.max(peak, now);
    }
    peaks.push([bus, peak + (held.get(bus) ?? 0)]);
  }
  // Null-prototype: a lookup for a bus the pattern does not use reads undefined, never an `Object.prototype` member.
  return Object.assign(Object.create(null) as Record<string, number>, Object.fromEntries(peaks));
}
