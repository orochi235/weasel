import { lerp, type Point } from '@weasel-js/geom';
import { add, dot, intersectRayPlane, lerpPoint, pointOnRay, scale as scaleBy, sub, type Aabb, type Vec3 } from '@weasel-js/geom/3d';
import type { Flat } from '@weasel-js/geom/nd';
import { cameraBasis } from '../orbit/camera';
import type { Axis } from './ground';
import type { Pose3 } from '../projection/pose3';
import { castOntoPlane, projectPoint, rayAt, rectOf, viewProjectionOf, type Viewport3d } from '../projection/project';
import { projectAabbToScreen } from '../projection/screen';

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
 * The screen point a drag across the level plane through `position` is cast from: where the middle of `box`, the
 * node's world box, draws once moved along `up` onto that plane, so the drag is measured at the node's own depth.
 * Where that does not cast, as for a box with no middle, it is where `position` draws, and failing that the middle of
 * the box on screen, then a point in its visible level section. `null` when none casts or the camera draws none of
 * the box. A snap session measures its moves from here too.
 */
export function levelAnchor(vp: Viewport3d, box: Aabb, position: Vec3, up: Vec3): Point | null {
  const screen = projectAabbToScreen(box, viewProjectionOf(vp), rectOf(vp));
  if (!screen) return null;
  const offset = dot(up, position);
  const casts = (at: Point | null) => (at && castOntoPlane(vp, at, up, offset) ? at : null);
  const center = scaleBy(add(box.min, box.max), 0.5);
  const level = sub(center, scaleBy(up, dot(up, center) - offset));
  return casts(projectPoint(level, vp)) ?? casts(projectPoint(position, vp))
    ?? casts({ x: screen.x + screen.width / 2, y: screen.y + screen.height / 2 })
    ?? casts(visibleLevelPoint(vp, box, up, offset));
}

/** The midpoint of the visible depth span of the box's level section. */
function visibleLevelPoint(vp: Viewport3d, { min, max }: Aabb, up: Vec3, offset: number): Point | null {
  const { eye, forward } = cameraBasis(vp.camera, vp.up);
  const { near, far } = vp.camera;
  const axes = ['x', 'y', 'z'] as const;
  if (!axes.every((a) => Number.isFinite(min[a]) && Number.isFinite(max[a]))) return null;
  const corners = Array.from({ length: 8 }, (_, i) => ({
    x: i & 1 ? max.x : min.x, y: i & 2 ? max.y : min.y, z: i & 4 ? max.z : min.z,
  }));
  const heights = corners.map((p) => dot(up, p) - offset);
  let shallow: { point: Vec3; depth: number } | undefined;
  let deep: typeof shallow;
  const section: Vec3[] = corners.filter((_, i) => heights[i] === 0);
  for (const [i, a] of corners.entries()) {
    for (const bit of [1, 2, 4]) {
      if (i & bit) continue;
      const h = heights[i]!;
      const k = heights[i | bit]!;
      if ((h < 0 && k > 0) || (h > 0 && k < 0)) section.push(lerpPoint(a, corners[i | bit]!, h / (h - k)));
    }
  }
  for (const point of section) {
    const depth = dot(forward, sub(point, eye));
    if (!shallow || depth < shallow.depth) shallow = { point, depth };
    if (!deep || depth > deep.depth) deep = { point, depth };
  }
  if (!shallow || !deep || shallow.depth > far || deep.depth < near) return null;
  const depth = (Math.max(near, shallow.depth) + Math.min(far, deep.depth)) / 2;
  const point = shallow.depth === deep.depth ? shallow.point
    : lerpPoint(shallow.point, deep.point, (depth - shallow.depth) / (deep.depth - shallow.depth));
  return projectPoint(point, vp);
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

type Reached = Pick<LevelDrag, 'from' | 'reach'>;

/** Depths along the camera's `forward`: where `drag` began, what `delta` adds, and the most the drag's reach allows. */
function depthsOf(vp: Viewport3d, drag: Reached, delta: Vec3) {
  const { near, far } = vp.camera;
  const { eye, forward } = cameraBasis(vp.camera, vp.up);
  return {
    forward, near, start: dot(sub(drag.from, eye), forward), gain: dot(delta, forward), limit: lerp(near, far, drag.reach),
  };
}

/** Whether `delta` from the point a {@link LevelDrag} began at ends within the drag's reach. */
export function inReach(vp: Viewport3d, drag: Reached, delta: Vec3): boolean {
  const { start, gain, near, limit } = depthsOf(vp, drag, delta);
  const depth = start + gain;
  return depth >= near && depth <= limit * (1 + 1e-9);
}

/** A line keeping its depth to within this, per unit along it, never comes back within reach. */
const LEVEL_DEPTH = 1e-9;

/**
 * `delta`, a point of the gesture's `input`, itself when it is {@link inReach}, and otherwise the point of `input`
 * where the reach ends: back toward where the drag began, or along a line that does not pass through there. A line
 * past the reach at one depth throughout has no such point, and keeps `delta`.
 */
export function heldInReach(vp: Viewport3d, drag: Reached, delta: Vec3, input: Flat): Vec3 {
  if (inReach(vp, drag, delta)) return delta;
  const { forward, start, gain, near, limit } = depthsOf(vp, drag, delta);
  // Keep a clipped landing far enough inside the near plane to survive projection rounding.
  const edge = start + gain < near ? near + 1e-9 * Math.min(vp.camera.far - near, Math.max(near, Math.abs(start))) : limit;
  const [dir, second] = input.dirs;
  if (!dir || second || input.at.every((c) => c === 0)) {
    return scaleBy(delta, Math.min(1, Math.max(0, (edge - start) / gain)));
  }
  const line = { x: dir[0]!, y: dir[1]!, z: dir[2]! };
  const rate = dot(line, forward);
  return Math.abs(rate) <= LEVEL_DEPTH ? delta : add(delta, scaleBy(line, (edge - start - gain) / rate));
}

/** `pose` dragged `d` on screen from its {@link levelAnchor}, `box` being its world box, across the plane through it
 *  normal to `up`, as far as {@link dragOnLevel} goes. */
export function draggedOnLevel(
  vp: Viewport3d, box: Aabb, pose: Pose3,
  d: { x: number; y: number }, up: Vec3, upAxis: Axis,
): Pose3 {
  const from = levelAnchor(vp, box, pose.position, up);
  const drag = from && dragOnLevel(vp, from, d, up, dot(up, pose.position));
  return drag ? movedOnLevel(pose, sub(drag.to, drag.from), up, upAxis) : pose;
}
