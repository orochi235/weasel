import { wrapPositive } from '@weasel-js/geom';
import { BREAK_SIDE } from '../outlineStations';
/**
 * Common range filter used by offsetAt-style effects. `range` is `[start, end]` as
 * fractions of `totalCss` in `[0, 1]`, where `end > start` includes a single contiguous
 * segment and `end < start` wraps around the closing point of the perimeter. Returns
 * the multiplier 1 inside the range and 0 outside (no feather yet — kept simple). A range
 * with an end that is not a finite number reads as none, as the effects' other params read
 * one as their default.
 */
export function rangeMask(s: number, totalCss: number, range?: [number, number]): number {
  if (!range) return 1;
  const [a, b] = range;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 1;
  // A range of no length, `[1, 0]` too, whose ends both name the closing point, draws nothing.
  if (a === b || a - b >= 1) return 0;
  const at = wrapPositive(s, totalCss);
  const from = a * totalCss;
  const to = b * totalCss;
  // The closing point is both 0 and 1, so a range ending at 1 takes it too.
  if (a < b) return (at >= from && at <= to) || (at === 0 && b >= 1) ? 1 : 0;
  // Wrapping range like [0.9, 0.1].
  return at >= from || at <= to ? 1 : 0;
}

/** Where `range` starts and ends, as arc lengths: the outline jumps there when an effect is cut off. */
export function rangeBreaks(totalCss: number, range?: [number, number]): number[] {
  if (!range) return [];
  const [a, b] = range;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return [];
  if (a === b || a - b >= 1 || (a <= 0 && b >= 1)) return [];
  const start = a * totalCss;
  return [wrapPositive(start - BREAK_SIDE / 2, totalCss), start, b * totalCss];
}

/** The stretch of a badge's perimeter an effect is kept to. */
export interface BadgeRangeMaskParams {
  /** Optional `[start, end]` as fractions of totalCss (0..1). Restricts the effect to a
   *  contiguous slice of the perimeter; `end < start` wraps around. */
  range?: [number, number];
}
