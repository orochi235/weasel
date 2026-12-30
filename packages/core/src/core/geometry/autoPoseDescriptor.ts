import { type Path, type PolygonPath, type Rect } from '@weasel-js/geom';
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

/** True for a pose that is a geom polygon, `commands`, `coords`, and all. */
export const isPolygonPathPose = (p: unknown): p is PolygonPath => isPathLike(p) && p.kind === 'polygon';

/** True for a pose with numeric top-level `x`/`y`/`width`/`height` — the only
 *  shape the rect descriptor and the kit's built-in painters can read. */
export function isRectPose(p: unknown): p is { x: number; y: number; width: number; height: number; rotation?: number } {
  if (!p || typeof p !== 'object') return false;
  const r = p as Record<string, unknown>;
  return typeof r.x === 'number' && typeof r.y === 'number'
    && typeof r.width === 'number' && typeof r.height === 'number';
}

/** Whether `p` is a `{kind: 'rect'}` drawn in a frame of its own: a rotation or a `transform`, which no geom `RectPath`
 *  holds and the rect painter draws. */
const isFramedRect = (p: unknown): p is Bounds => {
  const pose = p as (Bounds & { kind?: unknown }) | null | undefined;
  return pose?.kind === 'rect' && (typeof pose.rotation === 'number' || pose.transform !== undefined);
};

/** Whether `p` is read through `pathPoseDescriptor`: a Path that no frame of its own turns. */
export const readsAsPath = (p: unknown): p is Path => isPathLike(p) && !isFramedRect(p);

/** Per-call dispatch: a Path pose routes to `pathPoseDescriptor`, and
 *  anything else to `RECT_POSE_DESCRIPTOR`, so neither a Path scene nor a
 *  `RotatedPose` one needs a descriptor of its own. A `{kind: 'rect'}` pose
 *  with a `rotation` or a `transform` is drawn in that frame, so it is read as
 *  a rect pose and keeps both, and its `kind`. */
export const AUTO_POSE_DESCRIPTOR: PoseDescriptor<unknown> = {
  getBounds: (p) => readsAsPath(p)
    ? pathPoseDescriptor.getBounds(p)
    : RECT_POSE_DESCRIPTOR.getBounds(p as Rect),
  remapBounds: (p, src, dst) => readsAsPath(p)
    ? pathPoseDescriptor.remapBounds(p, src, dst)
    : RECT_POSE_DESCRIPTOR.remapBounds(p as Rect, src, dst),
  // The result carries no frame, so only the template's kind counts.
  fromBounds: (b, template) => isPathLike(template)
    ? pathPoseDescriptor.fromBounds(b, template)
    : RECT_POSE_DESCRIPTOR.fromBounds(b, template as Bounds),
  translate: (p, dx, dy) => readsAsPath(p)
    ? pathPoseDescriptor.translate!(p, dx, dy)
    : RECT_POSE_DESCRIPTOR.translate!(p as Rect, dx, dy),
  lerp: (a, b, t) => {
    const pa = isPathLike(a), pb = isPathLike(b);
    if (pa !== pb) throw new Error('AUTO_POSE_DESCRIPTOR.lerp: cannot interpolate a Path pose and a rect pose');
    const asPaths = pa && !(a.kind === 'rect' && (b as Path).kind === 'rect' && (isFramedRect(a) || isFramedRect(b)));
    return asPaths ? pathPoseDescriptor.lerp!(a, b as Path, t) : RECT_POSE_DESCRIPTOR.lerp!(a as Bounds, b as Bounds, t);
  },
  axes: (p) => (isPolygonPathPose(p)
    ? pathPoseDescriptor.axes!(p) as never
    : isRectPose(p) ? RECT_POSE_DESCRIPTOR.axes!(p) as never : null),
  getRotation: (p) => {
    if (readsAsPath(p)) return 0;
    const r = (p as { rotation?: unknown }).rotation;
    return typeof r === 'number' ? r : 0;
  },
  // A Path with no frame has nowhere to hold a rotation (see `pathPoseDescriptor`).
  // Everything else flows through `wrapWithPoseRotation`'s x/y/w/h gate at
  // paint time, so report `true` and let the wrapper no-op for poses
  // missing AABB fields.
  supportsRotation: (p) => !readsAsPath(p),
  withRotation: (p, rotation) => readsAsPath(p) ? p : { ...(p as object), rotation },
  withTransform: (p, transform) => !readsAsPath(p) && isRectPose(p) ? RECT_POSE_DESCRIPTOR.withTransform!(p, transform) : p,
};
