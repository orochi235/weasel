import { penner, placeStops, type Ease, type LinearPoint } from '@msb235/blits';

/** How many steps stand in for a ramp in another space as plain sRGB stops: enough that a hue arc reads as a curve. */
export const RAMP_SAMPLES = 24;

/** A fraction as a CSS percentage, without the last digits a product by 100 leaves. */
export const percent = (v: number): string => `${Number((v * 100).toPrecision(12))}%`;

/** One point a sampled ramp reads its color at: `before` approaching from below, `after` leaving above. */
export interface RampSample {
  t: number;
  before: string;
  after: string;
}

/** How far to either side of a break its two colors are read. */
const BREAK_SIDE = 1e-9;

/**
 * Where a sampled ramp from 0 to 1 takes its colors: `samples + 1` even steps, and each of `breaks` inside the span,
 * in order. A break is where the ramp may jump or turn, such as a gradient stop, so it is read from both sides and
 * a jump there stays a jump. One at 0 or 1 is read there and just inside, never outside the span.
 */
export function rampSamples(colorAt: (t: number) => string, samples: number, breaks: readonly number[] = []): RampSample[] {
  const even = Array.from({ length: samples + 1 }, (_, i) => i / samples);
  const inside = breaks.filter((t) => t > 0 && t < 1);
  const at = [...new Set([...even, ...inside])].sort((a, b) => a - b);
  return at.map((t) => {
    if (!breaks.includes(t)) {
      const color = colorAt(t);
      return { t, before: color, after: color };
    }
    return { t, before: colorAt(Math.max(0, t - BREAK_SIDE)), after: colorAt(Math.min(1, t + BREAK_SIDE)) };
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
