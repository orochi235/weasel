import type { Behind, TargetState } from '../target';
import type { Codec } from './codec';
import { scaleVelocityBy, sumVelocities, zeroOffset } from './offsetMath';

/** How much of the move of `b`, an animation on `s`, shows on each axis: what its holds leave of
 *  it, and what a hold released over it kept. */
export function showingOfMove(s: TargetState, b: Behind, includeKept = true): number[] {
  const h = s.holds;
  const n = s.axes.count;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) out[i] = (1 - (h ? h.store.cover[h.row * n + i]! : 0)) * (includeKept && b.kept ? b.kept[i]! : 1);
  return out;
}

/**
 * How fast what holds `key` moves `s`, as blits read it at the last frame: the voices tagged with
 * the key on `s`'s own subject where `own` says so, those on its row's moves, which run on subjects
 * of their own, and a run handed to the compositor under the key, through its blits motion. Null
 * where none of them moves it. Of each move it counts what shows past the holds, so where the move is
 * among the target's own voices, what the holds hide comes off, whoever reads those. A spring that `replaces` the key reads its own subject itself.
 */
export function velocityFor(codec: Pick<Codec, 'velocity'>, s: TargetState, key: string, own: boolean): number[] | null {
  const found: number[][] = [];
  const add = (v: readonly number[] | null): void => {
    if (v) found.push(v.slice());
  };
  if (own) add(codec.velocity(s, key));
  for (const b of s.behind) {
    const showing = showingOfMove(s, b);
    if (b.move) {
      const v = codec.velocity(b, key);
      if (v) add(scaleVelocityBy(s.axes, b.left(), v, showing));
    } else if (b.tag === key && showing.some((w) => w !== 1)) {
      add(scaleVelocityBy(s.axes, b.left(), b.leaving(), showing.map((w) => w - 1)));
    }
  }
  if (s.handoff) add(s.handoff.velocity(key));
  if (found.length < 2) return found[0] ?? null;
  // A rotation's velocities add as angular velocities, at the offset the target's voices showed.
  const at = s.slot ? Array.from(s.slot.cols.subarray(s.slot.at, s.slot.at + s.axes.count)) : zeroOffset(s.axes);
  return sumVelocities(s.axes, at, found);
}
