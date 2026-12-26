import { lerp } from './lerp';

/** The value a linear ramp from `from` at `start` to `to` at `end` has reached at `t`, all on one clock: `to` once
 *  it has ended, and with none running (`end` not after `t`). */
export function rampedValue(from: number, to: number, start: number, end: number, t: number): number {
  if (!(end > t)) return to;
  const span = end - start;
  return lerp(from, to, span > 0 ? Math.max(0, (t - start) / span) : 1);
}
