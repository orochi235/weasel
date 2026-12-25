import { penner, placeStops, type Ease, type LinearPoint } from '@msb235/blits';
import { rampStops, type ColorRamp } from './ramp';
import { lerp } from './scalar';

/** How many steps stand in for a ramp in another space as plain sRGB stops: enough that a hue arc reads as a curve. */
export const RAMP_SAMPLES = 24;

/** A fraction as a CSS percentage, without the last digits a product by 100 leaves. */
export const percent = (v: number): string => `${Number((v * 100).toPrecision(12))}%`;

/** One point a sampled ramp reads its value at, a hex color unless said: `before` approaching from below, `after`
 *  leaving above. */
export interface RampSample<T = string> {
  t: number;
  before: T;
  after: T;
}

/** How far to either side of a break its two colors are read, as a fraction of the span sampled. */
const BREAK_SIDE = 1e-9;

/**
 * Where a sampled ramp takes its values from `span[0]` to `span[1]`, 0 to 1 unless given: `samples + 1` even steps, and
 * each of `breaks` inside the span, in order. A break is where the ramp may jump or turn, such as a gradient stop, so
 * it is read from both sides and a jump there stays a jump. One at an end of the span is read there and just inside,
 * never outside it.
 */
export function rampSamples<T = string>(
  colorAt: (t: number) => T, samples: number, breaks: readonly number[] = [], span: readonly [from: number, to: number] = [0, 1],
): RampSample<T>[] {
  const [from, to] = span;
  const side = BREAK_SIDE * (to - from);
  const inside = [...new Set(breaks)].filter((t) => t >= from - side && t <= to + side);
  // A step a rounding error away from a break is that break: read as a place of its own, it would land on the jump.
  const isBreak = (t: number): boolean => inside.some((at) => Math.abs(at - t) <= side);
  const even = Array.from({ length: samples + 1 }, (_, i) => lerp(from, to, i / samples));
  const between = inside.filter((at) => at > from && at < to && !even.some((t) => Math.abs(at - t) <= side));
  return [...even, ...between].sort((a, b) => a - b).map((t) => {
    if (!isBreak(t)) {
      const value = colorAt(t);
      return { t, before: value, after: value };
    }
    return { t, before: colorAt(Math.max(from, t - 2 * side)), after: colorAt(Math.min(to, t + 2 * side)) };
  });
}

/** An easing with more places to jump or turn than this is read at this many even ones instead. */
const MAX_BREAKS = 128;

const evenly = (parts: number): number[] => Array.from({ length: parts - 1 }, (_, i) => (i + 1) / parts);

/** The input of each point of a `linear` easing, as blits' `curve` resolves them: ends with none take 0 and 1, one
 *  behind another moves up to it, and a run with none is spread evenly. */
function linearInputs(points: readonly LinearPoint[]): number[] {
  const given = points.flatMap((point): (number | undefined)[] => (typeof point === 'number' || point.length < 2 ? [undefined] : point.slice(1)));
  given[0] ??= 0;
  given[given.length - 1] ??= 1;
  let most = -Infinity;
  return placeStops(given.map((at) => (at === undefined ? { value: null } : { value: null, at: (most = Math.max(most, at)) }))).map(({ at }) => at);
}

/** The inputs of a bezier easing at even steps along the curve, so they crowd together where it is steep. */
const bezierInputs = ([x1, , x2]: readonly [number, number, number, number]): number[] =>
  evenly(RAMP_SAMPLES).map((t) => ((1 - t) * (x1 * (1 - t) + x2 * t) * 3 + t * t) * t);

/** Where inside 0..1 an easing may jump, turn a corner, or run steeper than even samples follow. */
export function easeBreaks(ease: Ease | undefined): number[] {
  // The easings CSS names are gentle enough for even samples; Penner's are data to read like any other.
  const shape = typeof ease === 'string' && Object.hasOwn(penner, ease) ? penner[ease as keyof typeof penner] : ease;
  if (typeof shape !== 'object') return [];
  if ('steps' in shape && shape.steps !== undefined) return evenly(Math.min(shape.steps, MAX_BREAKS));
  if ('bezier' in shape && shape.bezier !== undefined) return bezierInputs(shape.bezier);
  if (!('linear' in shape) || shape.linear === undefined) return [];
  return shape.linear.length > MAX_BREAKS ? evenly(MAX_BREAKS) : linearInputs(shape.linear);
}

/** How many even places an easing with no jump or turn of its own is read at, so a span narrower than a whole ramp's
 *  steps still bends. */
const GENTLE_SAMPLES = 8;

/** Where along a ramp its color may jump or turn, for {@link rampSamples}: at each stop, and wherever the easing into
 *  one jumps, turns, or bends. */
export function rampBreaks(stops: ColorRamp['stops']): number[] {
  if (stops.length === 0) return [];
  return placeStops(rampStops(stops, () => null)).flatMap(({ at, ease }, i, placed) => {
    const from = i === 0 ? at : placed[i - 1]!.at;
    if (ease === undefined || at <= from) return [at];
    const turns = easeBreaks(ease);
    return [...(turns.length > 0 ? turns : evenly(GENTLE_SAMPLES)).map((f) => lerp(from, at, f)), at];
  });
}

/**
 * The colors between two stops, `f` of the way across, as stops of their own for a plain blend to run through. The
 * two ends are left out, and the color just inside one is given where `eases` make it another color.
 */
export function segmentSamples(colorAt: (f: number) => string, eases: readonly (Ease | undefined)[]): { f: number; color: string }[] {
  const out: { f: number; color: string }[] = [];
  const start = colorAt(BREAK_SIDE), end = colorAt(1 - BREAK_SIDE);
  // Past the stop rather than at it, where the last color wins and the stop's own has to.
  if (start !== colorAt(0)) out.push({ f: BREAK_SIDE, color: start });
  for (const { t, before, after } of rampSamples(colorAt, RAMP_SAMPLES, eases.flatMap(easeBreaks)).slice(1, -1)) {
    out.push({ f: t, color: before });
    if (after !== before) out.push({ f: t, color: after });
  }
  if (end !== colorAt(1)) out.push({ f: 1, color: end });
  return out;
}
