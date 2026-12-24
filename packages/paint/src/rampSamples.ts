import type { Ease } from '@msb235/blits';

/** How many steps stand in for a ramp in another space as plain sRGB stops: enough that a hue arc reads as a curve. */
export const RAMP_SAMPLES = 24;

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
 * a jump there stays a jump.
 */
export function rampSamples(colorAt: (t: number) => string, samples: number, breaks: readonly number[] = []): RampSample[] {
  const even = Array.from({ length: samples + 1 }, (_, i) => i / samples);
  const inside = breaks.filter((t) => t > 0 && t < 1);
  const at = [...new Set([...even, ...inside])].sort((a, b) => a - b);
  return at.map((t) => {
    if (!breaks.includes(t) || t <= 0 || t >= 1) {
      const color = colorAt(t);
      return { t, before: color, after: color };
    }
    return { t, before: colorAt(t - BREAK_SIDE), after: colorAt(t + BREAK_SIDE) };
  });
}

/** An easing of more steps than this is sampled as if it were smooth. */
const MAX_STEPS = 128;

/** Where inside 0..1 an easing may jump. */
export function easeJumps(ease: Ease | undefined): number[] {
  if (typeof ease !== 'object') return [];
  if (ease.steps !== undefined) {
    const { steps } = ease;
    return steps > MAX_STEPS ? [] : Array.from({ length: steps - 1 }, (_, i) => (i + 1) / steps);
  }
  // Two of a `linear` easing's points meet only at an input one of them names.
  return (ease.linear ?? []).flatMap((point) => (typeof point === 'number' ? [] : point.slice(1)));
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
  for (const { t, before, after } of rampSamples(colorAt, RAMP_SAMPLES, eases.flatMap(easeJumps)).slice(1, -1)) {
    out.push({ f: t, color: before });
    if (after !== before) out.push({ f: t, color: after });
  }
  if (end !== colorAt(1)) out.push({ f: 1, color: end });
  return out;
}
