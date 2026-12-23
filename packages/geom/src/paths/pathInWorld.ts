/**
 * Project a leaf path from its source frame into world coordinates given a
 * `{x, y, width, height, rotation?}` pose.
 *
 * RectPaths can't carry rotation as-is (they're axis-aligned by definition);
 * a non-zero `pose.rotation` on a rect promotes the result to a polygon so
 * the four corners are baked into world coords.
 */

import { transformPoint, rectToRect } from '../affine';
import type { Path, PolygonPath } from '../path';
import { pathThroughPoseFrame, poseFrameInverseOf, poseFrameOf, type PoseLinear } from '../poseFrame';
import { boundsOfPath } from './bounds';
import { translatePath } from './transform';
import { transformPath } from './transformPath';

/** Subset of pose fields this helper consumes: `x/y/width/height` define an
 *  AABB whose unrotated center is the rotation pivot. */
export interface PathInWorldPose {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  transform?: PoseLinear;
}

/**
 * Project a stored path into the pose's **local frame**: rebase its AABB onto
 * the pose box. It does NOT apply `pose.rotation`; `pathInWorld` composes
 * this with the rotation wrap.
 *
 * Rects rebase onto the pose's `width`/`height` because resize updates the pose,
 * not the stored `RectPath` — so the live size lives on the pose.
 */
export function pathInPoseBox(path: Path, pose: PathInWorldPose): Path {
  if (path.kind === 'rect') {
    if (
      path.x === pose.x && path.y === pose.y
      && path.width === pose.width && path.height === pose.height
    ) return path;
    return { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height };
  }
  // Polygon: rebase the path's own AABB into the pose box. For geometry-in-data
  // nodes whose pose box was resized independently, it scales the contents to fill the box.
  const b = boundsOfPath(path);
  if (b.x === pose.x && b.y === pose.y && b.width === pose.width && b.height === pose.height) {
    return path;
  }
  const m = rectToRect(b.x, b.y, b.width, b.height, pose.x, pose.y, pose.width, pose.height);
  return transformPath(path, m);
}

/**
 * Bake `pose` into `path`'s coordinates so the returned path is positioned
 * in world space. Never mutates inputs; where the pose leaves `path` where it
 * is, returns `path` itself, so a caller that edits the result copies it first.
 */
export function pathInWorld(path: Path, pose: PathInWorldPose): Path {
  // Shares `pathInPoseBox` with the renderer so world geometry never diverges
  // from what's painted.
  const local = pathInPoseBox(path, pose);

  // The pose's rotation and its `transform` about its AABB center, as the renderer draws them: corners resolved
  // first under a stretch that is not uniform.
  return pathThroughPoseFrame(local, pose);
}

/**
 * Inverse of `pathInWorld` for a path in **world** space: the stored path
 * in the pose's own frame plus the pose that draws it there. The pose's
 * `rotation` and `transform` are preserved, and its AABB fields are fit to
 * the result. The new box's center is placed where the old frame carries it,
 * since the pivot moves with the box: `pathInWorld(result.path, result.pose)`
 * reproduces `worldPath` whether or not its bounds changed. Under a pose that
 * stretches or skews, rounded corners are stored as the curves they draw, since
 * no radius in the pose's frame draws them back. Under a singular
 * `transform`, which has no way back, the path is stored as drawn and the
 * pose's `transform` becomes the identity and its `rotation` zero, so the round trip still holds.
 */
export function worldEditToStorage<P extends PathInWorldPose>(
  pose: P,
  worldPath: PolygonPath,
): { pose: P; path: PolygonPath };
export function worldEditToStorage<P extends PathInWorldPose>(pose: P, worldPath: Path): { pose: P; path: Path };
export function worldEditToStorage<P extends PathInWorldPose>(
  pose: P,
  worldPath: Path,
): { pose: P; path: Path } {
  const frame = poseFrameOf(pose);
  const back = frame && poseFrameInverseOf(pose);
  const unrotated = back ? transformPath(worldPath, back, { expandCorners: true }) : worldPath;
  const b = boundsOfPath(unrotated);
  const aligned = translatePath(unrotated, -b.x, -b.y);
  if (frame && !back) {
    // A singular `transform` has no way back: the path is stored as drawn, under a pose that draws it as stored.
    return {
      pose: { ...pose, x: b.x, y: b.y, width: b.width, height: b.height, rotation: 0, transform: [1, 0, 0, 1] },
      path: aligned,
    };
  }
  let x = b.x, y = b.y;
  if (back) {
    const [cx, cy] = transformPoint(frame, b.x + b.width / 2, b.y + b.height / 2);
    x = cx - b.width / 2;
    y = cy - b.height / 2;
  }
  return {
    pose: { ...pose, x, y, width: b.width, height: b.height },
    path: aligned,
  };
}
