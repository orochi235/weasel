import { penner, placeStops, type Ease, type LinearPoint } from '@msb235/blits';
import { rampStops, type ColorRamp } from './ramp';
import { lerp } from './scalar';

/** How many even steps a ramp drawn as plain stops begins from. */
export const RAMP_SAMPLES = 24;

/** How many of those steps a span covering `share` of its ramp begins with, and one wider than its ramp has no more. */
export const spanSteps = (share: number): number => Math.max(1, Math.ceil(Math.min(1, share) * RAMP_SAMPLES - 1e-9));

/** A fraction as a CSS percentage, without the last digits a product by 100 leaves, and never past what a number holds. */
export const percent = (v: number): string => `${Number(Math.max(-1e308, Math.min(1e308, v * 100)).toPrecision(12))}%`;

/** One point a sampled ramp reads its value at, a hex color unless said: `before` approaching from below, `after`
 *  leaving above. */
export interface RampSample<T = string> {
  t: number;
  before: T;
  after: T;
}

/** How far to either side of a break its two colors are read, as a fraction of the span sampled. */
export const BREAK_SIDE = 1e-9;

/** Whether any of `places`, in order, is within `reach` of `t`. */
function isNear(places: readonly number[], t: number, reach: number): boolean {
  let [lo, hi] = [0, places.length];
  while (lo < hi) {
    const middle = (lo + hi) >> 1;
    if (places[middle]! < t - reach) lo = middle + 1;
    else hi = middle;
  }
  return lo < places.length && places[lo]! <= t + reach;
}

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
  const inside = [...new Set(breaks)].filter((t) => t >= from - side && t <= to + side).sort((a, b) => a - b);
  // A step a rounding error away from a break is that break: read as a place of its own, it would land on the jump.
  const isBreak = (t: number): boolean => isNear(inside, t, side);
  const even = Array.from({ length: samples + 1 }, (_, i) => lerp(from, to, i / samples));
  const between = inside.filter((at) => at > from && at < to && !isNear(even, at, side));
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

/** The easings CSS names are gentle enough for even samples; Penner's are data to read like any other. */
const easeShape = (ease: Ease | undefined): Ease | undefined =>
  (typeof ease === 'string' && Object.hasOwn(penner, ease) ? penner[ease as keyof typeof penner] : ease);

/** Where inside 0..1 an easing in its plain form may jump, turn a corner, or run steeper than even samples follow. */
export function easeBreaks(ease: Ease | undefined): number[] {
  const shape = easeShape(ease);
  if (typeof shape !== 'object') return [];
  if ('steps' in shape && shape.steps !== undefined) return evenly(Math.min(shape.steps, MAX_BREAKS));
  if ('bezier' in shape && shape.bezier !== undefined) return bezierInputs(shape.bezier);
  if (!('linear' in shape) || shape.linear === undefined) return [];
  return shape.linear.length > MAX_BREAKS ? evenly(MAX_BREAKS) : linearInputs(shape.linear);
}

/** Every place inside 0..1 an easing in its plain form jumps or turns, where it runs straight between them; `undefined`
 *  for one that curves, or has too many. */
export function easeCorners(ease: Ease): number[] | undefined {
  const shape = easeShape(ease);
  if (typeof shape !== 'object') return undefined;
  const pieces = ('steps' in shape && shape.steps) || ('linear' in shape && shape.linear?.length);
  return pieces && pieces <= MAX_BREAKS ? easeBreaks(shape) : undefined;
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
 * `samples` of the way between two stops, read by a sampler over just those two, as stops of their own for a plain blend
 * to run through. The two ends are left out, and the color just inside one is given where the way in or out of it jumps.
 */
export function segmentStops(samples: readonly RampSample[]): { f: number; color: string }[] {
  const last = samples.length - 1;
  return samples.flatMap(({ t, before, after }, i) => [
    ...(i > 0 && (i < last || after !== before) ? [{ f: t, color: before }] : []),
    // Past the first stop rather than at it, where the last color wins and the stop's own has to.
    ...(i < last && after !== before ? [{ f: i === 0 ? BREAK_SIDE : t, color: after }] : []),
  ]);
}
