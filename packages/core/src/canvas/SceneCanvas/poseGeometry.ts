/**
 * Pose-shape helpers shared by `<SceneCanvas>` internals. Every bounds read goes through a
 * `PoseDescriptor`, defaulting to `AUTO_POSE_DESCRIPTOR`, so a consumer-supplied descriptor
 * reaches hit-test, marquee, and bounds extraction alike.
 */
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { transformPoint, pathContainsPoint, strokeHitTest, type Affine, growRect } from '@weasel-js/geom';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { framedBounds } from 'core/geometry/poseDescriptor';
import { positiveBox } from 'core/geometry/unionBounds';
import { AUTO_POSE_DESCRIPTOR, isPathLike } from 'core/geometry/autoPoseDescriptor';
import { poseFrameInverseOf, poseFrameOf, poseLinearOf } from '@weasel-js/geom';
import { hasSlop, slopForStrokeHit, type ScreenSlop } from 'core/viewport/screenSlop';

export { isPathLike };

export function aabbOfPose<TPose>(
  pose: TPose,
  descriptor: PoseDescriptor<unknown> = AUTO_POSE_DESCRIPTOR,
): Bounds {
  return positiveBox(descriptor.getBounds(pose));
}

/** Default slop for the stroke-distance hit-test on paths, in world units. Independent of
 *  the stroke's rendered width, which the hit-test layer doesn't know. */
const DEFAULT_PATH_STROKE_SLOP = 4;

/** A containment slop: `reach` world units the caller knows the ink extends
 *  past the pose (a stroke's outward half-width), then `px`/`scale` of screen
 *  slop measured from there. */
export interface PoseSlop extends ScreenSlop {
  reach?: number;
}

/**
 * @param tolerance - Grab slop. A number is **world** units and grows the
 *   AABB test and the path stroke-distance test alike; a {@link PoseSlop}
 *   is measured on screen, from `reach` world units out. Defaults to
 *   {@link DEFAULT_PATH_STROKE_SLOP} for path-like poses and to `0` for rect poses.
 */
export function poseContains<TPose>(
  pose: TPose,
  wx: number,
  wy: number,
  tolerance?: number | PoseSlop,
  descriptor: PoseDescriptor<unknown> = AUTO_POSE_DESCRIPTOR,
  boxOnly = false,
): boolean {
  return containsInFrame(pose, wx, wy, tolerance, descriptor, null, false, boxOnly);
}

/**
 * Containment for `<SceneCanvas>`'s default `pickEvery`. When the pose has a
 * frame (`poseFrameOf`: a rotation, a `transform`, or both), takes the query
 * point back through it and tests in the pose's own box frame, mirroring the
 * renderer's wrap so the click target matches the drawn shape. A pose with no
 * frame tests directly, and one whose `transform` is singular draws nothing and
 * contains nothing.
 *
 * Rotation comes from the descriptor when one is supplied, and otherwise from
 * `pose.rotation`, the convention the renderer reads. A `tolerance` is a
 * distance in world or on screen whatever the frame; only a `PoseSlop`'s
 * `reach` is in the pose's own frame, where the stroke it stands for is drawn.
 */
export function poseContainsRotated<TPose>(
  pose: TPose,
  wx: number,
  wy: number,
  tolerance?: number | PoseSlop,
  descriptor: PoseDescriptor<unknown> = AUTO_POSE_DESCRIPTOR,
  boxOnly = false,
): boolean {
  return poseContainsInFrame(pose, wx, wy, tolerance, descriptor, pose, boxOnly);
}

/** Containment for geometry drawn through a separate pose's frame, as a derived path is. */
export function poseContainsInFrame(
  geometry: unknown, wx: number, wy: number, tolerance: number | PoseSlop | undefined,
  descriptor: PoseDescriptor<unknown>, pose: unknown, boxOnly = false,
): boolean {
  const framed = descriptor === AUTO_POSE_DESCRIPTOR ? pose : framedBounds(pose, descriptor);
  const frame = poseFrameOf(framed);
  if (!frame) return containsInFrame(geometry, wx, wy, tolerance, descriptor, null, false, boxOnly);
  const back = poseFrameInverseOf(framed);
  if (!back) return false;
  const [lx, ly] = transformPoint(back, wx, wy);
  return containsInFrame(geometry, lx, ly, tolerance, descriptor, frame, poseLinearOf(framed) !== null, boxOnly);
}

const WORLD_SCALE = { x: 1, y: 1 };

/** `(x, y)` is in the pose's own frame, which reaches world by `frame`.
 *  `stretched` is whether that frame changes lengths: it carries a `transform`. */
function containsInFrame<TPose>(
  pose: TPose,
  x: number,
  y: number,
  tolerance: number | PoseSlop | undefined,
  descriptor: PoseDescriptor<unknown>,
  frame: Affine | null,
  stretched: boolean,
  boxOnly: boolean,
): boolean {
  const pathLike = !boxOnly && isPathLike(pose);
  const world = typeof tolerance === 'object' ? undefined
    : tolerance ?? (pathLike ? DEFAULT_PATH_STROKE_SLOP : 0);
  // A world distance is not one in a stretched frame, so it is tested through
  // the frame, as a screen slop is: at a scale of one.
  const throughFrame = stretched && world !== undefined && world > 0;
  const reach = throughFrame ? 0 : world ?? (tolerance as PoseSlop).reach ?? 0;
  const screen = throughFrame ? { px: world, scale: WORLD_SCALE }
    : typeof tolerance === 'object' ? tolerance : undefined;
  const { opts } = slopForStrokeHit(screen, frame);
  if (pathLike) {
    // Inside the filled region, or within stroke slop.
    if (pathContainsPoint(pose, x, y)) return true;
    return strokeHitTest(pose, x, y, reach, opts);
  }
  const b = aabbOfPose(pose, descriptor);
  // `reach` is the caller's budget for being at least as generous as whatever
  // refinement follows: the stroke's outward reach, which this function
  // cannot see. Grown square, so it contains the round band the refinement
  // tests.
  const grown = { kind: 'rect' as const, ...growRect(b, reach) };
  if (pathContainsPoint(grown, x, y)) return true;
  // Most nodes a walk asks about are nowhere near the point: past the band on either axis, no edge is within it.
  if (frame === null && screen !== undefined) {
    const bx = screen.px / Math.abs(screen.scale.x), by = screen.px / Math.abs(screen.scale.y);
    if (x < grown.x - bx || x > grown.x + grown.width + bx || y < grown.y - by || y > grown.y + grown.height + by) return false;
  }
  return hasSlop(screen) && strokeHitTest(grown, x, y, 0, opts);
}
