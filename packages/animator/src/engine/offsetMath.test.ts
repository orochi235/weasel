import { quatFromAxisAngle, quatMultiply, type Quat } from '@weasel-js/geom/3d';
import { describe, expect, it } from 'vitest';
import type { TargetAxes } from '../target';
import {
  applyOffset, composeOffsets, composeVelocities, invertOffset, isZeroOffset, lerpAxes, nearerSign,
  offsetBetween, offsetUnder, rotationBlocks, scaleOffset, shareOf, sumVelocities, velocityUnder,
  withoutOffset, zeroOffset,
} from './offsetMath';

/** [x, a, qx, qy, qz, qw]: a plain axis, an angle, then a rotation. */
const axes = { count: 6, angles: [1], rotations: [2], to: (v: number[]) => v, from: (a: ArrayLike<number>) => Array.from(a) } as TargetAxes<unknown>;
const about = (deg: number, x = 0, y = 0, z = 1): Quat => quatFromAxisAngle({ x, y, z }, (deg * Math.PI) / 180);
const row = (x: number, a: number, q: Quat): number[] => [x, a, ...q];
/** The rotation in `r`, signed so `w` is not negative: `q` and `−q` are one rotation. */
const turn = (r: readonly number[]): number[] => {
  const q = r.slice(2, 6);
  return q[3]! < 0 ? q.map((x) => -x) : q;
};
const close = (a: readonly number[], b: readonly number[]) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i]!, 9));

describe('offsetMath', () => {
  it('moves nothing at rest: 0, and the identity on a rotation', () => {
    expect(zeroOffset(axes)).toEqual([0, 0, 0, 0, 0, 1]);
    expect(isZeroOffset(axes, [0, 0, 0, 0, 0, -1])).toBe(true);
    expect(isZeroOffset(axes, [0, 0, 0, 0, 0.1, 1])).toBe(false);
  });

  it('shows `from` over a committed `to`', () => {
    const from = row(3, 0.5, about(70, 1, 1, 0));
    const to = row(1, 0.25, about(-20));
    close(applyOffset(axes, to, offsetBetween(axes, from, to)), [3, 0.5, ...turn(from)]);
  });

  it('composes rotations by the Hamilton product, outer first', () => {
    const a = row(1, 0, about(90));
    const b = row(2, 0, about(90, 1, 0, 0));
    const ab = composeOffsets(axes, a, b);
    expect(ab[0]).toBe(3);
    close(ab.slice(2), quatMultiply(about(90), about(90, 1, 0, 0)));
    close(withoutOffset(axes, ab, b), a);
    close(offsetUnder(axes, ab, a), b);
    close(composeOffsets(axes, a, invertOffset(axes, a)), zeroOffset(axes));
  });

  it('scales a rotation by turning part of its angle, past 1 too', () => {
    const a = row(4, 0, about(80));
    close(scaleOffset(axes, a, 0.5), row(2, 0, about(40)));
    close(scaleOffset(axes, a, 1.5), row(6, 0, about(120)));
    close(scaleOffset(axes, a, 0), zeroOffset(axes));
  });

  it('takes a rotation the short way: -q is the same turn', () => {
    const q = about(30);
    const minus = q.map((x) => -x) as unknown as Quat;
    close(offsetBetween(axes, row(0, 0, minus), row(0, 0, [0, 0, 0, 1])), row(0, 0, q));
  });

  it('answers the share of a rotation as the ratio of the angles', () => {
    const s = shareOf(axes, row(1, 0, about(30)), row(4, 0, about(60)));
    close(s, [0.25, 0, 0.5, 0.5, 0.5, 0.5]);
  });

  it('slerps between two values of the target', () => {
    const mid = lerpAxes(axes, row(0, 0, about(0)), row(2, 0, about(90)), 0.5);
    close(mid, row(1, 0, about(45)));
  });

  it('flips a key to the sign nearer the key before', () => {
    const r = row(0, 0, about(10).map((x) => -x) as unknown as Quat);
    nearerSign(axes, r, row(0, 0, about(0)));
    close(r, row(0, 0, about(10)));
  });

  it('adds velocities as angular velocities on a rotation', () => {
    // At q, spinning at ω about z is q' = ½ q ⊗ [0, 0, ω, 0].
    const q = row(0, 0, about(40, 1, 0, 0));
    const spin = (w: number): number[] => {
      const d = quatMultiply(q.slice(2) as unknown as Quat, [0, 0, w, 0]).map((x) => x / 2);
      return [w, 0, ...d];
    };
    close(sumVelocities(axes, q, [spin(1), spin(2)]), spin(3));
  });

  it('composes and splits velocities exactly', () => {
    const a = row(0, 0, about(30));
    const b = row(0, 0, about(50, 0, 1, 0));
    const va = [1, 0, 0.1, 0.2, 0, -0.05];
    const vb = [2, 0, 0, 0.3, 0.1, 0];
    const v = composeVelocities(axes, a, va, b, vb);
    close(velocityUnder(axes, a, va, b, v), vb);
  });

  it('refuses rotations that overlap or do not fit', () => {
    const bad = (rotations: number[], angles: number[] = []) =>
      () => rotationBlocks({ ...axes, rotations, angles } as TargetAxes<unknown>);
    expect(bad([3])).toThrow(/does not fit/);
    expect(bad([0, 2])).toThrow(/two rotations/);
    expect(bad([1], [1])).toThrow(/two rotations, or a rotation and an angle/);
  });
});
