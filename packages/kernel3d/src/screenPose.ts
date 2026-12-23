/**
 * Screen rectangles and deltas resolved into 3D poses. A screen rectangle names
 * a pose only once something says how far away it is; each of these takes the
 * depth the pose already has.
 */

import {
  add, dot, intersectRayPlane, len, pointOnRay, quatIdentity, scale as scaleBy, sub, type Aabb, type Vec3,
} from '@weasel-js/geom/3d';
import { cameraBasis } from './camera';
import type { Axis } from './ground';
import type { Pose3 } from './pose3';
import type { ScreenRect } from './screen';
import { castOntoPlane, rayAt, type Viewport3d } from './project';
import { lerp, type Point } from '@weasel-js/geom';

/**
 * The plane through `p` that faces the camera.
 *
 * This is the depth choice the kit's reverse contracts need: a screen
 * rectangle names a pose only once something says how far away it is, and the
 * answer is "as far as it already was". Nothing resolved on this plane changes
 * depth, and one screen pixel is the same world distance everywhere on it.
 */
function viewPlaneAt(vp: Viewport3d, p: Vec3): { normal: Vec3; offset: number } {
  const normal = cameraBasis(vp.camera, vp.up).forward;
  return { normal, offset: dot(normal, p) };
}

/** Where a screen point lands on `plane`, or `null` when it casts no ray. */
function onPlane(
  vp: Viewport3d,
  plane: { normal: Vec3; offset: number },
  point: { x: number; y: number },
): Vec3 | null {
  return castOntoPlane(vp, point, plane.normal, plane.offset);
}

/** `pose` moved by `delta`, which lies in its level plane. Where `up` is `upAxis` itself, that axis is
 *  kept exactly rather than through the rounding in `delta`; a tilted `up` has no one axis to keep. */
function movedOnLevel(pose: Pose3, delta: Vec3, up: Vec3, upAxis: Axis): Pose3 {
  const moved = add(pose.position, delta);
  const onAxis = (['x', 'y', 'z'] as const).every((a) => a === upAxis || up[a] === 0);
  return { ...pose, position: onAxis ? { ...moved, [upAxis]: pose.position[upAxis] } : moved };
}

/** How many halvings find where a drag leaves what the camera draws of its level plane: under a millionth of it. */
const REACH_STEPS = 24;

/** Where the ray through `point` meets `plane` no further along than `reach` (1 is the far plane), or `null`. */
function castWithin(
  vp: Viewport3d, plane: { normal: Vec3; offset: number }, point: { x: number; y: number }, reach: number,
): { at: Vec3; t: number } | null {
  const ray = rayAt(vp, point);
  const t = ray && intersectRayPlane(ray, plane.normal, plane.offset);
  return ray && t !== null && t <= reach ? { at: pointOnRay(ray, t), t } : null;
}

/** A drag across a level plane, in world. */
export interface LevelDrag {
  from: Vec3;
  /** Where the pointer casts, or the last place it did within {@link reach}. */
  to: Vec3;
  /** How far along a ray the drag may land: 1 is the far plane, and more where it began past that. */
  reach: number;
}

/**
 * The drag of `d` on screen from the screen point `from`, across the plane at `height` along `up`. Dragged past where
 * the camera draws that plane, toward or over its horizon, it stops at the last place the camera draws, rather than
 * flying off or going back to where it started. `null` when `from` does not cast onto the plane.
 */
export function dragOnLevel(vp: Viewport3d, from: Point, d: Point, up: Vec3, height: number): LevelDrag | null {
  const level = { normal: up, offset: height };
  const before = castWithin(vp, level, from, Infinity);
  if (!before) return null;
  // A node already past the far plane may move as far as it is.
  const reach = Math.max(1, before.t);
  const at = (s: number) => castWithin(vp, level, { x: from.x + d.x * s, y: from.y + d.y * s }, reach);
  let after = at(1);
  if (!after) {
    let [lo, hi] = [0, 1];
    for (let i = 0; i < REACH_STEPS; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid)) lo = mid;
      else hi = mid;
    }
    after = (lo > 0 ? at(lo) : null) ?? before;
  }
  return { from: before.at, to: after.at, reach };
}

/** `delta` from the point a {@link LevelDrag} began at, itself when it ends within the drag's reach and cut short at
 *  that reach when it does not. */
export function heldInReach(vp: Viewport3d, drag: Pick<LevelDrag, 'from' | 'reach'>, delta: Vec3): Vec3 {
  const { near, far } = vp.camera;
  const { eye, forward } = cameraBasis(vp.camera, vp.up);
  const limit = lerp(near, far, drag.reach);
  const start = dot(sub(drag.from, eye), forward);
  const gain = dot(delta, forward);
  if (!(start + gain > limit * (1 + 1e-9))) return delta;
  return scaleBy(delta, Math.min(1, Math.max(0, (limit - start) / gain)));
}

/** `pose` dragged `d` on screen from the middle of `box`, its screen box, across the plane through it normal to `up`,
 *  as far as {@link dragOnLevel} goes. */
export function draggedOnLevel(
  vp: Viewport3d, box: ScreenRect, pose: Pose3,
  d: { x: number; y: number }, up: Vec3, upAxis: Axis,
): Pose3 {
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const drag = dragOnLevel(vp, from, d, up, dot(up, pose.position));
  return drag ? movedOnLevel(pose, sub(drag.to, drag.from), up, upAxis) : pose;
}

/**
 * `pose`, whose world box is `world` and screen box is `box`, under the src→dst screen map,
 * applied at the box's own depth: the box's screen anchor moves the way the rectangle does,
 * and both ends of that move are read back off the plane through the box's center, so the
 * world delta is exact rather than a scaled screen one. The scale is taken about that center,
 * so a primitive whose box is off its origin lands where the rectangle does too.
 *
 * The scale is uniform. The rectangle names two extents and a pose has
 * three, so there is no reading in which a screen box resizes a solid
 * per-axis; the geometric mean is the one factor that agrees with both
 * of the extents it does name, and a rectangle with no width or no height
 * names only the other.
 */
export function remappedPose(
  vp: Viewport3d, world: Aabb, box: ScreenRect, pose: Pose3, src: ScreenRect, dst: ScreenRect,
): Pose3 {
  const kx = src.width === 0 ? 1 : dst.width / src.width;
  const ky = src.height === 0 ? 1 : dst.height / src.height;
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const to = {
    x: from.x + (dst.x - src.x) + (from.x - src.x) * (kx - 1),
    y: from.y + (dst.y - src.y) + (from.y - src.y) * (ky - 1),
  };

  const mid = scaleBy(add(world.min, world.max), 0.5);
  const center = Number.isFinite(mid.x + mid.y + mid.z) ? mid : pose.position;
  const plane = viewPlaneAt(vp, center);
  const before = onPlane(vp, plane, from);
  const after = onPlane(vp, plane, to);
  if (!before || !after) return pose;

  const k = uniformFactor(src, kx, ky);
  // Scaling about the position carries the center's offset from it by k; take the excess back off.
  const drift = scaleBy(sub(center, pose.position), k - 1);
  return {
    ...pose,
    position: sub(add(pose.position, sub(after, before)), drift),
    scale: scaleBy(pose.scale, k),
  };
}

/** The one factor a uniform resize takes from the per-axis ones: their geometric mean, or the one `src` has an
 *  extent to give, or 1 when it has neither. */
function uniformFactor(src: ScreenRect, kx: number, ky: number): number {
  if (src.width === 0) return src.height === 0 ? 1 : Math.abs(ky);
  return src.height === 0 ? Math.abs(kx) : Math.sqrt(Math.abs(kx * ky));
}

type WorldAxis = 'x' | 'y' | 'z';

/**
 * The extents of a world-axis-aligned box that covers `width` by `height` across `right` and `up`, the view plane's
 * axes, with the axis `forward` lies most along taking the geometric mean of the other two. A box's span across
 * a direction is the sum of its extents, each weighted by how much its axis lies along that direction, so each
 * extent takes some of both sides at once under an oblique view. Where no box covers the rectangle so, too thin for
 * how the view meets the axes, it takes the shape a view down that axis would, as large as fits inside it.
 */
function extentsCovering(width: number, height: number, basis: { right: Vec3; up: Vec3; forward: Vec3 }): Vec3 {
  const axes: WorldAxis[] = ['x', 'y', 'z'];
  const along = (v: Vec3, a: WorldAxis) => Math.abs(v[a]);
  const d = axes.reduce((m, a) => (along(basis.forward, a) > along(basis.forward, m) ? a : m));
  const [p0, q0] = axes.filter((a) => a !== d) as [WorldAxis, WorldAxis];
  const [p, q] = along(basis.right, p0) >= along(basis.right, q0) ? [p0, q0] : [q0, p0];
  // Extents a = s², b = (ρs)², and their mean ρs²: each side is s² times a quadratic in ρ, so their ratio fixes ρ.
  const span = (v: Vec3, rho: number) => along(v, p) + along(v, d) * rho + along(v, q) * rho * rho;
  const [acrossQ, upQ] = [height * along(basis.right, q), width * along(basis.up, q)];
  const rho = positiveRoot(
    // A difference down to rounding is none.
    Math.abs(acrossQ - upQ) <= 1e-12 * (acrossQ + upQ) ? 0 : acrossQ - upQ,
    height * along(basis.right, d) - width * along(basis.up, d),
    height * along(basis.right, p) - width * along(basis.up, p),
  );
  const out = { x: 0, y: 0, z: 0 };
  if (rho === null || !(span(basis.right, rho) > 0) || !Number.isFinite(rho * rho)) {
    // As large as it can be while its outline stays inside the rectangle.
    const across = (v: Vec3) => along(v, p) * width + along(v, q) * height + along(v, d) * Math.sqrt(width * height);
    const fit = Math.min(width / across(basis.right), height / across(basis.up));
    const k = Number.isFinite(fit) ? fit : 1;
    out[p] = width * k;
    out[q] = height * k;
    out[d] = Math.sqrt(width * height) * k;
    return out;
  }
  const s2 = width / span(basis.right, rho);
  out[p] = s2;
  out[q] = rho * rho * s2;
  out[d] = rho * s2;
  return out;
}

/** The root of `a ρ² + b ρ + c` that is zero or more, the smaller when both are; `null` when neither is. */
function positiveRoot(a: number, b: number, c: number): number | null {
  const disc = b * b - 4 * a * c;
  if (!(disc >= 0)) return null;
  // The form that does not cancel, and its partner by Vieta: `-c / b`, where `a` is 0 and the other is infinite.
  const q = -(b + Math.sign(b || 1) * Math.sqrt(disc)) / 2;
  const roots = [q / a, c / q].filter((r) => Number.isFinite(r) && r >= 0);
  return roots.length > 0 ? Math.min(...roots) : null;
}

/**
 * The world box `bounds` covers at the template's depth, as a pose; the template when a corner
 * casts no ray.
 *
 * The rectangle is flat and a box is not, so the box's extents are the
 * ones whose outline across the view plane is the rectangle, with the
 * extent along the world axis the camera looks most along the geometric
 * mean of the other two. Looking down an axis, that is the rectangle's own
 * width and height and their mean. The result is world-axis-aligned and
 * unrotated: the pose carries none of the template's shape, which is the
 * contract, and it takes only its depth.
 *
 * Extents are written as `scale`, so this reads a pose as carrying a
 * unit primitive — the same assumption `aabbOfPose` makes by default.
 */
export function poseFromBounds(vp: Viewport3d, bounds: ScreenRect, template: Pose3): Pose3 {
  const basis = cameraBasis(vp.camera, vp.up);
  const plane = viewPlaneAt(vp, template.position);

  const corners: Vec3[] = [];
  for (const [x, y] of [
    [bounds.x, bounds.y],
    [bounds.x + bounds.width, bounds.y],
    [bounds.x, bounds.y + bounds.height],
    [bounds.x + bounds.width, bounds.y + bounds.height],
  ]) {
    const corner = onPlane(vp, plane, { x, y });
    if (!corner) return template;
    corners.push(corner);
  }

  const [c0, c1, c2, c3] = corners as [Vec3, Vec3, Vec3, Vec3];
  return {
    position: scaleBy(add(add(c0, c1), add(c2, c3)), 0.25),
    rotation: quatIdentity(),
    scale: extentsCovering(len(sub(c1, c0)), len(sub(c2, c0)), basis),
  };
}
