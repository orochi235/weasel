import type { TargetState } from '../target';
import type { Codec } from './codec';
import { sumVelocities, zeroOffset } from './offsetMath';

/**
 * How fast what holds `key` moves `s`, as blits read it at the last frame: the voices tagged with
 * the key on `s`'s own subject where `own` says so, those on its row's moves, which run on subjects
 * of their own, and a run handed to the compositor under the key, through its blits motion. Null
 * where none of them moves it. A spring that `replaces` the key reads its own subject itself.
 */
export function velocityFor(codec: Pick<Codec, 'velocity'>, s: TargetState, key: string, own: boolean): number[] | null {
  const found: number[][] = [];
  const add = (v: readonly number[] | null): void => {
    if (v) found.push(v.slice());
  };
  if (own) add(codec.velocity(s, key));
  for (const b of s.behind) if (b.move) add(codec.velocity(b, key));
  if (s.handoff) add(s.handoff.velocity(key));
  if (found.length < 2) return found[0] ?? null;
  // A rotation's velocities add as angular velocities, at the offset the target's voices showed.
  const at = s.slot ? Array.from(s.slot.cols.subarray(s.slot.at, s.slot.at + s.axes.count)) : zeroOffset(s.axes);
  return sumVelocities(s.axes, at, found);
}
