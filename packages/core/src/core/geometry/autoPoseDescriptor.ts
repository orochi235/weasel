import type { Path, Rect } from '@weasel-js/geom';
import { pathPoseDescriptor } from './pathPoseDescriptor';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from './poseDescriptor';
import type { Bounds } from 'core/viewport/fitViewToBounds';

/** True for Path-shaped poses: a `{kind: 'rect'}`, or a `{kind: 'polygon'}`
 *  holding the packed `commands` and `coords` a geom polygon has, so a pose of
 *  its own that only borrows the discriminator is not one. Useful for callers
 *  that need to fork between `pathPoseDescriptor` and `RECT_POSE_DESCRIPTOR`
 *  without forcing the consumer to wire `poseDescriptor` explicitly. */
export function isPathLike(p: unknown): p is Path {
  if (!p || typeof p !== 'object' || !('kind' in p)) return false;
  const r = p as { kind: unknown; commands?: unknown; coords?: unknown };
  return r.kind === 'rect' || (r.kind === 'polygon' && r.commands != null && r.coords != null);
}

/** True for a pose with numeric top-level `x`/`y`/`width`/`height` — the only
 *  shape the rect descriptor and the kit's built-in painters can read. */
export function isRectPose(p: unknown): p is { x: number; y: number; width: number; height: number; rotation?: number } {
  if (!p || typeof p !== 'object') return false;
  const r = p as Record<string, unknown>;
  return typeof r.x === 'number' && typeof r.y === 'number'
    && typeof r.width === 'number' && typeof r.height === 'number';
}

/** Per-call dispatch: if the pose looks like a Path, route to
 *  `pathPoseDescriptor`; otherwise treat as a plain rect pose. Avoids forcing
 *  demos with Path TPose to wire `poseDescriptor={pathPoseDescriptor}`
 *  explicitly. `getRotation` reads a non-Path pose's `rotation`, so a
 *  `RotatedPose` scene needs no descriptor of its own. */
export const AUTO_POSE_DESCRIPTOR: PoseDescriptor<unknown> = {
  getBounds: (p) => isPathLike(p)
    ? pathPoseDescriptor.getBounds(p)
    : RECT_POSE_DESCRIPTOR.getBounds(p as Rect),
  remapBounds: (p, src, dst) => isPathLike(p)
    ? pathPoseDescriptor.remapBounds(p, src, dst)
    : RECT_POSE_DESCRIPTOR.remapBounds(p as Rect, src, dst),
  fromBounds: (b, template) => isPathLike(template)
    ? pathPoseDescriptor.fromBounds(b, template)
    : RECT_POSE_DESCRIPTOR.fromBounds(b, template as Bounds),
  translate: (p, dx, dy) => isPathLike(p)
    ? pathPoseDescriptor.translate!(p, dx, dy)
    : RECT_POSE_DESCRIPTOR.translate!(p as Rect, dx, dy),
  lerp: (a, b, t) => {
    const pa = isPathLike(a), pb = isPathLike(b);
    if (pa !== pb) throw new Error('AUTO_POSE_DESCRIPTOR.lerp: cannot interpolate a Path pose and a rect pose');
    return pa ? pathPoseDescriptor.lerp!(a as Path, b as Path, t) : RECT_POSE_DESCRIPTOR.lerp!(a as Bounds, b as Bounds, t);
  },
  axes: (p) => (isPathLike(p)
    ? pathPoseDescriptor.axes!(p) as never
    : isRectPose(p) ? RECT_POSE_DESCRIPTOR.axes!(p) as never : null),
  getRotation: (p) => {
    if (isPathLike(p)) return 0;
    const r = (p as { rotation?: unknown }).rotation;
    return typeof r === 'number' ? r : 0;
  },
  // Path-shaped poses can't carry rotation (see `pathPoseDescriptor`).
  // Everything else flows through `wrapWithPoseRotation`'s x/y/w/h gate at
  // paint time, so report `true` and let the wrapper no-op for poses
  // missing AABB fields.
  supportsRotation: (p) => !isPathLike(p),
  withRotation: (p, rotation) => isPathLike(p) ? p : { ...(p as object), rotation },
  withTransform: (p, transform) => !isPathLike(p) && isRectPose(p) ? RECT_POSE_DESCRIPTOR.withTransform!(p, transform) : p,
};
