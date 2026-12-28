/**
 * Screen rectangles and deltas resolved into 3D poses. A screen rectangle names
 * a pose only once something says how far away it is; each of these takes the
 * depth the pose already has.
 */

import {
  add, dot, intersectRayPlane, len, pointOnRay, quatIdentity, scale as scaleBy, sub,
  type Aabb, type Mat4, type Vec3,
} from '@weasel-js/geom/3d';
import { cameraBasis } from './camera';
import type { Axis } from './ground';
import { aabbOfPose, type Pose3 } from './pose3';
import { projectAabbToScreen, type ScreenRect } from './screen';
import { castOntoPlane, projectPoint, rayAt, rectOf, viewProjectionOf, type Viewport3d } from './project';
import { rootNear } from './rootNear';
import { lerp, type Point } from '@weasel-js/geom';
import type { Flat } from '@weasel-js/geom/nd';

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
 * The screen point a drag across the level plane through `position` is cast from: where the middle of `box`, the
 * node's world box, draws once moved along `up` onto that plane, so the drag is measured at the node's own depth.
 * Where that does not cast, as for a box with no middle, it is where `position` draws, and failing that the middle of
 * the box on screen. `null` when none casts or the camera draws none of the box. A snap session measures its moves
 * from here too.
 */
export function levelAnchor(vp: Viewport3d, box: Aabb, position: Vec3, up: Vec3): Point | null {
  const screen = projectAabbToScreen(box, viewProjectionOf(vp), rectOf(vp));
  if (!screen) return null;
  const offset = dot(up, position);
  const casts = (at: Point | null) => (at && castOntoPlane(vp, at, up, offset) ? at : null);
  const center = scaleBy(add(box.min, box.max), 0.5);
  const level = sub(center, scaleBy(up, dot(up, center) - offset));
  return casts(projectPoint(level, vp)) ?? casts(projectPoint(position, vp))
    ?? casts({ x: screen.x + screen.width / 2, y: screen.y + screen.height / 2 });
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
    forward, start: dot(sub(drag.from, eye), forward), gain: dot(delta, forward), limit: lerp(near, far, drag.reach),
  };
}

/** Whether `delta` from the point a {@link LevelDrag} began at ends within the drag's reach. */
export function inReach(vp: Viewport3d, drag: Reached, delta: Vec3): boolean {
  const { start, gain, limit } = depthsOf(vp, drag, delta);
  return !(start + gain > limit * (1 + 1e-9));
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
  const { forward, start, gain, limit } = depthsOf(vp, drag, delta);
  const [dir, second] = input.dirs;
  if (!dir || second || input.at.every((c) => c === 0)) {
    return scaleBy(delta, Math.min(1, Math.max(0, (limit - start) / gain)));
  }
  const line = { x: dir[0]!, y: dir[1]!, z: dir[2]! };
  const rate = dot(line, forward);
  return Math.abs(rate) <= LEVEL_DEPTH ? delta : add(delta, scaleBy(line, (limit - start - gain) / rate));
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

/** A pose moved across the view plane and resized to be tried against a screen rectangle: `across` and `down` in
 *  world units from where it stood, `sizes` as natural logs of factors on what the caller resizes. */
type PoseAt = (across: number, down: number, sizes: readonly number[]) => Pose3;

/** How far off the wanted rectangle, relative to the pane and where the rectangle is, a solved pose may draw. */
const SCREEN_TOLERANCE = 1e-7;

/** How often a pose too near the camera to draw whole is halved to start from one that does. */
const SHRINKS = 8;

/**
 * The pose `poseAt` gives whose world box draws as wanted, or null when no such pose is found, as where the box would
 * reach the near plane. `miss` answers how far a drawn rectangle is off, in px, a part per thing asked of it. The
 * search starts from `start`, in the terms of `poseAt`.
 */
function poseDrawing(
  vp: Viewport3d, worldBox: (pose: Pose3) => Aabb, poseAt: PoseAt, start: { across: number; down: number; sizes: number },
  want: Point, miss: (drawn: ScreenRect) => readonly number[], alreadyClipped = false,
): Pose3 | null {
  const viewProjection = viewProjectionOf(vp);
  const pane = rectOf(vp);
  const drawn = (x: readonly number[]): readonly number[] | null => {
    const box = worldBox(poseAt(x[0]! * unit, x[1]! * unit, x.slice(2)));
    const rect = alreadyClipped || nearestDepth(box, viewProjection) >= 0
      ? projectAabbToScreen(box, viewProjection, pane) : null;
    return rect && [rect.x + rect.width / 2 - want.x, rect.y + rect.height / 2 - want.y, ...miss(rect)];
  };
  // About one px at the start's depth, so a step of any unknown reads alike.
  const { eye, forward } = cameraBasis(vp.camera, vp.up);
  const depth = Math.abs(dot(sub(poseAt(0, 0, Array<number>(start.sizes).fill(0)).position, eye), forward));
  const unit = (2 * Math.max(depth, vp.camera.near) * Math.tan(vp.camera.fov / 2)) / pane.height;
  const tolerance = SCREEN_TOLERANCE * (1 + pane.width + pane.height + Math.abs(want.x - pane.x) + Math.abs(want.y - pane.y));
  const from = (size: number) => [
    { start: start.across / unit, step: 1e-4 }, { start: start.down / unit, step: 1e-4 },
    ...Array.from({ length: start.sizes }, () => ({ start: size, step: 1e-6 })),
  ];
  let size = 0;
  for (let i = 0; i < SHRINKS && start.sizes > 0 && !drawn(from(size).map((u) => u.start)); i++) size -= Math.LN2;
  const x = rootNear(from(size), tolerance, drawn);
  return x && poseAt(x[0]! * unit, x[1]! * unit, x.slice(2));
}

/** How far in front of the near plane the nearest corner of `box` is, in clip units; negative behind it. */
function nearestDepth({ min, max }: Aabb, m: Mat4): number {
  const side = (k: 'x' | 'y' | 'z', n: number) => n === 0 ? 0 : n * (n > 0 ? min[k] : max[k]);
  return side('x', m[2]! + m[3]!) + side('y', m[6]! + m[7]!) + side('z', m[10]! + m[11]!) + m[14]! + m[15]!;
}

/**
 * `pose`, whose world box `worldBox` answers, under the src→dst screen map: its own screen box goes where the map
 * takes it. The pose keeps its depth, moving across the view plane, and resizes uniformly about its position.
 *
 * The scale is uniform. The rectangle names two extents and a pose has
 * three, so there is no reading in which a screen box resizes a solid
 * per-axis; the geometric mean is the one factor that agrees with both
 * of the extents it does name, and a rectangle with no width or no height
 * names only the other. So the box lands on the mapped rectangle's middle, its
 * width and height multiplied by that factor in their geometric mean.
 *
 * Where no pose draws so, as one that would reach the near plane, it moves and scales as its box's middle would
 * were the box flat.
 */
export function remappedPose(
  vp: Viewport3d, worldBox: (pose: Pose3) => Aabb, pose: Pose3, src: ScreenRect, dst: ScreenRect,
): Pose3 {
  if (dst.x === src.x && dst.y === src.y && dst.width === src.width && dst.height === src.height) return pose;
  const world = worldBox(pose);
  const projection = viewProjectionOf(vp);
  const box = projectAabbToScreen(world, projection, rectOf(vp));
  if (!box) return pose;
  const kx = src.width === 0 ? 1 : dst.width / src.width;
  const ky = src.height === 0 ? 1 : dst.height / src.height;
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const to = {
    x: from.x + (dst.x - src.x) + (from.x - src.x) * (kx - 1),
    y: from.y + (dst.y - src.y) + (from.y - src.y) * (ky - 1),
  };

  const mid = scaleBy(add(world.min, world.max), 0.5);
  const center = Number.isFinite(mid.x + mid.y + mid.z) ? mid : pose.position;
  const alreadyClipped = nearestDepth(world, projection) < 0;
  const { eye, forward, right, up } = cameraBasis(vp.camera, vp.up);
  const { near, far } = vp.camera;
  const depth = dot(forward, sub(center, eye));
  const castDepth = Math.min(far, Math.max(near + (far - near) * Number.EPSILON, depth));
  const plane = { normal: forward, offset: dot(forward, eye) + castDepth };
  const before = onPlane(vp, plane, from);
  const after = onPlane(vp, plane, to);
  if (!before || !after) return pose;

  const onlyMoves = src.width === dst.width && src.height === dst.height;
  const k = onlyMoves ? 1 : uniformFactor(src, kx, ky);
  // Scaling about the position carries the center's offset from it by k; take the excess back off.
  const moved = sub(sub(after, before), scaleBy(sub(center, pose.position), k - 1));
  const start = { across: dot(moved, right), down: -dot(moved, up) };
  const poseAt: PoseAt = (across, down, [size]) => ({
    ...pose,
    position: add(pose.position, sub(scaleBy(right, across), scaleBy(up, down))),
    scale: onlyMoves || (k === 1 && size === undefined) ? pose.scale : scaleBy(pose.scale, size === undefined ? k : k * Math.exp(size)),
  });
  const sizeOf = sideRead(src, box);
  const solved = onlyMoves || k === 0 || !sizeOf
    ? poseDrawing(vp, worldBox, poseAt, { ...start, sizes: 0 }, to, () => [], alreadyClipped)
    : poseDrawing(vp, worldBox, poseAt, { ...start, sizes: 1 }, to, (drawn) => [sizeOf(drawn) - k * sizeOf(box)], alreadyClipped);
  return solved ?? poseAt(start.across, start.down, []);
}

/** The one length of a drawn box a uniform resize of `box` by `src` goes by: the geometric mean of the sides both
 *  have an extent along, or null when there are none. */
function sideRead(src: ScreenRect, box: ScreenRect): ((r: ScreenRect) => number) | null {
  const wide = src.width !== 0 && box.width > 0;
  const tall = src.height !== 0 && box.height > 0;
  if (wide && tall) return (r) => Math.sqrt(r.width * r.height);
  return wide ? (r) => r.width : tall ? (r) => r.height : null;
}

/** The one factor a uniform resize takes from the per-axis ones: their geometric mean, or the one `src` has an
 *  extent to give, or 1 when it has neither. */
function uniformFactor(src: ScreenRect, kx: number, ky: number): number {
  if (src.width === 0) return src.height === 0 ? 1 : Math.abs(ky);
  return src.height === 0 ? Math.abs(kx) : Math.sqrt(Math.abs(kx * ky));
}

type WorldAxis = 'x' | 'y' | 'z';

/** The world axes by how a view meets them: the one lying most across the screen, the other, and the one `forward`
 *  lies most along. */
function axesFor({ right, forward }: { right: Vec3; forward: Vec3 }): readonly [WorldAxis, WorldAxis, WorldAxis] {
  const axes: WorldAxis[] = ['x', 'y', 'z'];
  const d = axes.reduce((m, a) => (Math.abs(forward[a]) > Math.abs(forward[m]) ? a : m));
  const [p, q] = axes.filter((a) => a !== d) as [WorldAxis, WorldAxis];
  return Math.abs(right[p]) >= Math.abs(right[q]) ? [p, q, d] : [q, p, d];
}

/**
 * The extents of a world-axis-aligned box that covers `width` by `height` across `right` and `up`, the view plane's
 * axes, with the axis `forward` lies most along taking the geometric mean of the other two. A box's span across
 * a direction is the sum of its extents, each weighted by how much its axis lies along that direction, so each
 * extent takes some of both sides at once under an oblique view. Where no box covers the rectangle so, too thin for
 * how the view meets the axes, it takes the shape a view down that axis would, as large as fits inside it.
 */
function extentsCovering(width: number, height: number, basis: { right: Vec3; up: Vec3; forward: Vec3 }): Vec3 {
  const along = (v: Vec3, a: WorldAxis) => Math.abs(v[a]);
  const [p, q, d] = axesFor(basis);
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
    // A side the outline has no part along but rounding is met at any size.
    const room = (side: number, v: Vec3) => (across(v) > 1e-12 * (width + height) ? side / across(v) : Infinity);
    const fit = Math.min(room(width, basis.right), room(height, basis.up));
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
 * The world box that draws as `bounds` at the template's depth, as a pose; the template when a corner
 * casts no ray.
 *
 * The rectangle is flat and a box is not, so the box's extents are the
 * ones whose outline on screen, its nearer side drawn larger, is the
 * rectangle, with the extent along the world axis the camera looks most along
 * the geometric mean of the other two. The result is world-axis-aligned and
 * unrotated: the pose carries none of the template's shape, which is the
 * contract, and it takes only its depth.
 *
 * Where no box draws so, a rectangle too thin for the view or one whose box
 * would reach the near plane, the extents are `extentsCovering`'s on the view
 * plane through the template.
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
  const middle = scaleBy(add(add(c0, c1), add(c2, c3)), 0.25);
  const flat = extentsCovering(len(sub(c1, c0)), len(sub(c2, c0)), basis);
  const [p, q, d] = axesFor(basis);
  // An extent of nothing stays so: only the others have a size to find.
  const sized = [p, q].filter((a) => flat[a] > 0);
  const poseAt: PoseAt = (across, down, sizes) => {
    const scale = { ...flat };
    sized.forEach((a, i) => { scale[a] *= Math.exp(sizes[i] ?? 0); });
    if (sizes.length > 0) scale[d] = Math.sqrt(scale[p] * scale[q]);
    return { position: add(middle, sub(scaleBy(basis.right, across), scaleBy(basis.up, down))), rotation: quatIdentity(), scale };
  };
  const want = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  return poseDrawing(vp, aabbOfPose, poseAt, { across: 0, down: 0, sizes: sized.length }, want,
    (drawn) => [drawn.width - bounds.width, drawn.height - bounds.height]) ?? poseAt(0, 0, []);
}
