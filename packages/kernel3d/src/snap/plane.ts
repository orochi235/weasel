import { SNAP_AXIS_STEP, type SnapConstrain } from '@weasel-js/core/engine';
import { stepLine, type Flat } from '@weasel-js/geom/nd';
import { add, dot, scale, type Vec3 } from '@weasel-js/geom/3d';

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

export const tuple = (p: Vec3): number[] => [p.x, p.y, p.z];
export const vec3Of = (t: readonly number[]): Vec3 => ({ x: t[0]!, y: t[1]!, z: t[2]! });

/**
 * `H` for a 3D gesture: the plane `basis` spans, through the origin of
 * δ-space. While `snap.constrain` is held, an `'axis'` constraint holds δ to
 * the axes and diagonals of that plane, and an angle step holds it to the
 * line through `about` at the nearest multiple of the step.
 */
export function inputFlat3d(
  c: SnapConstrain | undefined, held: boolean, basis: readonly [Vec3, Vec3], delta0: Vec3, about: Vec3,
): Flat {
  const [u, v] = basis;
  if (!held || c === undefined || c === 'aspect') return { at: [0, 0, 0], dirs: [tuple(u), tuple(v)] };
  const step = c === 'axis' ? SNAP_AXIS_STEP : c.step;
  // Through the basis, so rounding in the cast leaves `about` no height off the plane.
  const on = add(scale(u, dot(about, u)), scale(v, dot(about, v)));
  return stepLine(tuple(c === 'axis' ? ZERO : on), tuple(delta0), [tuple(u), tuple(v)], step);
}
