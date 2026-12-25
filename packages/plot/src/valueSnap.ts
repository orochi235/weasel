/** Reading a dragged value off an axis: rounded to a step, with the axis's held ends reachable exactly. */
import { decimalsOf } from '@weasel-js/scale';

/**
 * `raw` rounded to `step`, held inside the ends of `domain` (either way round) that `held` names. A value at or past a
 * held end reads as that end exactly, so an end off the rounding grid (a max of 9.81 on a step of 0.1) is still
 * reached; only a value between the ends is rounded. An end not held lets the value run past it.
 */
export function snapToDomain(raw: number, domain: readonly [number, number], step: number, held: { lo: boolean; hi: boolean }): number {
  const lo = Math.min(domain[0], domain[1]);
  const hi = Math.max(domain[0], domain[1]);
  // A pointer placed on an end can read back a hair inside it.
  const slack = (hi - lo) * 1e-9;
  if (held.lo && raw <= lo + slack) return lo;
  if (held.hi && raw >= hi - slack) return hi;
  const v = Number((Math.round(raw / step) * step).toFixed(decimalsOf(step)));
  // Rounding a value just inside a held end can step past it.
  return Math.min(held.hi ? hi : Number.POSITIVE_INFINITY, Math.max(held.lo ? lo : Number.NEGATIVE_INFINITY, v));
}
