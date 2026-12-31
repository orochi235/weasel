/** The shapes a pick query tests a node against, beside the reach tree's boxes. */

import { intersectRayAabb, quatConjugate, quatRotate, sub, type Ray } from '@weasel-js/geom/3d';
import type { HalfSpace } from '@weasel-js/geom/nd';
import type { ReachRay } from '@weasel-js/core';
import type { Pose3 } from '../projection/pose3';
import { rectOf, viewProjectionOf, type Viewport3d } from '../projection/project';
import { screenToNdc, type ScreenRect } from '../projection/screen';

/** Grows a box by a relative epsilon, so rounding between the tree's tests
 *  and the exact ones only ever adds candidates. */
export function padBox(box: number[]): number[] {
  let m = 0;
  for (const v of box) if (Number.isFinite(v)) m = Math.max(m, Math.abs(v));
  const e = 1e-9 * (1 + m);
  return [box[0]! - e, box[1]! - e, box[2]! - e, box[3]! + e, box[4]! + e, box[5]! + e];
}

/** Widens each side plane, in NDC, past the rounding between it and the exact screen test. */
const NDC_SLACK = 1e-9;

/**
 * The four half-spaces a point must sit in for its screen point to fall in
 * `rect`'s columns and rows: `ndc.x >= a` is `clip.x - a * clip.w >= 0`
 * wherever `clip.w > 0`, which is linear in the world point. Each plane is
 * kept or dropped on its own, so a box survives exactly when its projection's
 * x span and y span each reach the rect — what the screen-box test asks —
 * and points behind the eye only ever add candidates.
 */
export function sidePlanes(vp: Viewport3d, rect: ScreenRect): HalfSpace[] {
  const m = viewProjectionOf(vp);
  const pane = rectOf(vp);
  const lo = screenToNdc({ x: rect.x, y: rect.y + rect.height }, pane);
  const hi = screenToNdc({ x: rect.x + rect.width, y: rect.y }, pane);
  // Column-major: row r of the matrix is m[r], m[4 + r], m[8 + r], m[12 + r].
  const row = (r: number) => [m[r]!, m[4 + r]!, m[8 + r]!, m[12 + r]!];
  const w = row(3);
  const plane = (r: number, a: number, sign: 1 | -1): HalfSpace => {
    const c = row(r);
    const e = [0, 1, 2, 3].map((j) => sign * (c[j]! - a * w[j]!));
    return { normal: [e[0]!, e[1]!, e[2]!], offset: e[3]! };
  };
  return [
    plane(0, lo.x - NDC_SLACK, 1),
    plane(0, hi.x + NDC_SLACK, -1),
    plane(1, lo.y - NDC_SLACK, 1),
    plane(1, hi.y + NDC_SLACK, -1),
  ];
}

/**
 * Where `ray` enters the unit cube `pose` carries, or null when it misses: the ray turned into the cube's frame about
 * its position, against the box of half its scale's size. A turn keeps `t`, and nothing is divided by the scale, so a
 * flat cube is still met.
 */
export function enterPosedCube(ray: Ray, pose: Pose3): number | null {
  const unturn = quatConjugate(pose.rotation);
  const half = { x: Math.abs(pose.scale.x) / 2, y: Math.abs(pose.scale.y) / 2, z: Math.abs(pose.scale.z) / 2 };
  return intersectRayAabb(
    { origin: quatRotate(unturn, sub(ray.origin, pose.position)), direction: quatRotate(unturn, ray.direction) },
    { min: { x: -half.x, y: -half.y, z: -half.z }, max: half },
  );
}

/** The tree's probe along `ray` as far as `maxT`, a hair past it, since the tree's slab test rounds differently. */
export function rayProbe(ray: Ray, maxT: number): ReachRay {
  const { origin: o, direction: d } = ray;
  return { origin: [o.x, o.y, o.z], dir: [d.x, d.y, d.z], tMax: maxT * (1 + 1e-12) + 1e-12 };
}
