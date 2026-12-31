/**
 * The ground: the plane through the origin at right angles to `up`. A drag
 * inserts onto it, and a 2D world lies on it when a 3D view meets one.
 */

import type { AimPoint } from '@weasel-js/core/engine';
import { add, dot, normalize, scale, sub, type Vec3 } from '@weasel-js/geom/3d';
import { castOntoPlane, type Viewport3d } from '../projection/project';

export type Axis = 'x' | 'y' | 'z';

/** `up`'s own axis, and the two it is not: a 2D world's x lies along `u` and its y along `v`. */
export interface GroundAxes {
  readonly u: Axis;
  readonly v: Axis;
  readonly up: Axis;
  /** -1 when `up` points down its axis, so height still grows along `up`. */
  readonly sign: 1 | -1;
  /** The ground's own directions, unit and at right angles: `u` and `v` are those axes turned onto the plane at
   *  right angles to `up`, and equal them when `up` lies along its axis, rounding aside. */
  readonly dirs: { readonly u: Vec3; readonly v: Vec3; readonly up: Vec3 };
}

const UNIT: Readonly<Record<Axis, Vec3>> = {
  x: { x: 1, y: 0, z: 0 },
  y: { x: 0, y: 1, z: 0 },
  z: { x: 0, y: 0, z: 1 },
};

const AXIS_ROUNDING = 1e-12;

/** `up`'s own axis is the one it leans along most. */
export function groundAxes(up: Vec3): GroundAxes {
  const x = Math.abs(up.x), y = Math.abs(up.y), z = Math.abs(up.z);
  const sign = (v: number): 1 | -1 => (v < 0 ? -1 : 1);
  const named = y >= x && y >= z
    ? { u: 'x', v: 'z', up: 'y', sign: sign(up.y) } as const
    : x >= z
      ? { u: 'y', v: 'z', up: 'x', sign: sign(up.x) } as const
      : { u: 'x', v: 'y', up: 'z', sign: sign(up.z) } as const;
  const n = normalize(up);
  // An `up` off its axis only by rounding, as a quarter turn leaves cos(π/2) ≈ 6e-17, has that axis's ground.
  if (Math.abs(n[named.u]) <= AXIS_ROUNDING && Math.abs(n[named.v]) <= AXIS_ROUNDING) {
    return { ...named, dirs: { u: UNIT[named.u], v: UNIT[named.v], up: scale(UNIT[named.up], named.sign) } };
  }
  const u = normalize(sub(UNIT[named.u], scale(n, dot(n, UNIT[named.u]))));
  const ev = UNIT[named.v];
  const v = normalize(sub(sub(ev, scale(n, dot(n, ev))), scale(u, dot(u, ev))));
  return { ...named, dirs: { u, v, up: n } };
}

/** Where the ray through `point`, in the coordinates the viewport's pointer points arrive in, meets the ground, or
 *  `null`. The camera turns about `up`, the world's. */
export function groundHit(viewport: Viewport3d, point: { x: number; y: number }, up: Vec3): Vec3 | null {
  return castOntoPlane({ ...viewport, up }, point, up, 0);
}

/** A world point as a 2D world reads it: its place along the ground's directions as x and y, its height as z. */
export function toAimPoint(p: Vec3, axes: GroundAxes): AimPoint {
  const { u, v, up } = axes.dirs;
  // `+ 0` keeps a point on the ground at height 0 rather than -0.
  return { x: dot(p, u) + 0, y: dot(p, v) + 0, z: dot(p, up) + 0 };
}

/** The world point an aim point names; a 2D world's point, with no z, lies on the ground. */
export function fromAimPoint(p: AimPoint, axes: GroundAxes): Vec3 {
  const { u, v, up } = axes.dirs;
  const out = add(add(scale(u, p.x), scale(v, p.y)), scale(up, p.z ?? 0));
  return { x: out.x + 0, y: out.y + 0, z: out.z + 0 };
}
