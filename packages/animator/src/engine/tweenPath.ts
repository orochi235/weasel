import type { TargetAxes } from '../target';
import type { TargetTweenOptions } from '../types';
import { requireShape } from './offsets';

/** The path of its own a tween on a target follows, as the target's axes: offsets from its
 *  destination are taken once the target has stored that, which its setter may round. */
export interface TweenPath {
  /** Its axes at its start. */
  readonly first: readonly number[];
  /** Its axes at linear progress `u`. Its ends were read as it was made, and are answered from that reading once. */
  at(u: number): number[];
}

/** The path `o` takes from `from`, from its `interpolator` or `interpolate`, with its start read, and its end when it
 *  starts there; null where it has neither. Throws what they do, or where either end is not the target's shape. */
export function tweenPath<T>(
  ax: TargetAxes<T>, o: Pick<TargetTweenOptions<T>, 'to' | 'interpolator' | 'interpolate'>, from: T,
  easing: (u: number) => number, atEnd: boolean,
): TweenPath | null {
  const path = o.interpolator ? o.interpolator(from, o.to)
    : o.interpolate ? (u: number) => o.interpolate!(from, o.to, u)
      : null;
  if (!path) return null;
  const axesAt = (u: number): number[] => requireShape(ax, ax.to(path(easing(u))), 'interpolator');
  const first = axesAt(0);
  const ends = new Map<number, number[]>([[0, first.slice()]]);
  if (atEnd) ends.set(1, axesAt(1));
  return {
    first,
    at(u) {
      const end = ends.get(u);
      if (!end) return axesAt(u);
      ends.delete(u);
      return end;
    },
  };
}

/** Whether a target found at `base` stands where `standing` said it would, but for rounding. */
export function standsAt(standing: readonly number[], base: readonly number[]): boolean {
  return standing.every((x, i) => Math.abs(x - base[i]!) <= 1e-9 * Math.max(1, Math.abs(x)));
}
