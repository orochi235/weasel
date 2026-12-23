import type { TargetAxes } from '../target';
import { applyOffset, offsetBetween, scaleOffset } from './offsetMath';

/** `value` with `delta` on it as a target's animations add theirs: plain axes add, and a rotation
 *  turns. `delta` is `axes.count` long. */
export function offsetValue<T>(axes: TargetAxes<T>, value: T, delta: ArrayLike<number>): T {
  const ax = axes as TargetAxes<unknown>;
  return axes.from(applyOffset(ax, axes.to(value), Array.from(delta)));
}

/** The straight way from `from` to `to`, as a tween with no `interpolate` travels it: an angle the
 *  short way round and a rotation along the short arc. Answers the value `t` of the way there,
 *  and past either end for a `t` outside 0 to 1. */
export function lineBetween<T>(axes: TargetAxes<T>, from: T, to: T): (t: number) => T {
  const ax = axes as TargetAxes<unknown>;
  const end = axes.to(to);
  const start = offsetBetween(ax, axes.to(from), end);
  return (t) => axes.from(applyOffset(ax, end, scaleOffset(ax, start, 1 - t)));
}
