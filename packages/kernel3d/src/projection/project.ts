/**
 * A viewport's two directions: a screen point to the ray it names, and a
 * world point to the screen point it draws at. Both speak the coordinate
 * space the host's pointer points arrive in.
 */

import { intersectRayPlane, pointOnRay, transformPoint4, type Mat4, type Ray, type Vec3 } from '@weasel-js/geom/3d';
import { cameraViewProjection, type Camera3d } from '../orbit/camera';
import { clipAt, depthSpan, inDepth, ndcToScreen, rayThroughScreenPoint, type Clip, type ScreenRect } from './screen';
import type { Point } from '@weasel-js/geom';

/** The camera and the pane it draws into; `width`/`height` are the pane's
 *  size in the same units as the pointer points. */
export interface Viewport3d {
  camera: Camera3d;
  width: number;
  height: number;
  /**
   * Where the pane sits in client coordinates. A 3D host works in one space
   * from the event to the ray — it passes the dispatcher an identity
   * `clientToWorld` — so the deps subtract this rather than the dispatcher.
   */
  originX?: number;
  originY?: number;
  /**
   * The world's up, which the camera turns about and keeps upright on screen. Default +y. Every function taking a
   * `World3d` sets it from `World3d.up`, overriding what is here, so a `ViewportSource` leaves it out; set it only
   * on a viewport handed straight to `projectPoint`, `projectSnapMarks` and the like.
   */
  up?: Vec3;
}

/**
 * The viewport the view `viewId` looks through, read on every dep call so a
 * dep always sees the current camera and pane. `viewId` is a `<CanvasView>`'s
 * id; absent or `null`, the surface's own camera.
 */
export type ViewportSource = (viewId?: string | null) => Viewport3d;

/** The pane, in the coordinate space the host's points arrive in. The origin
 *  defaults to the client origin — a host that fills the window passes none. */
export function rectOf(viewport: Viewport3d): ScreenRect {
  return {
    x: viewport.originX ?? 0,
    y: viewport.originY ?? 0,
    width: viewport.width,
    height: viewport.height,
  };
}

export function viewProjectionOf(viewport: Viewport3d) {
  // A pane with no height has no aspect and nothing projects into it, so any finite one stands in.
  return cameraViewProjection(viewport.camera, viewport.width / (viewport.height > 0 ? viewport.height : 1), viewport.up);
}

export function rayAt(viewport: Viewport3d, point: Point): Ray | null {
  return rayThroughScreenPoint(point, rectOf(viewport), viewProjectionOf(viewport));
}

/** Where the ray through `point` meets the plane `normal · p = offset`, or
 *  `null` when the point casts no ray or the ray misses the plane. */
export function castOntoPlane(viewport: Viewport3d, point: Point, normal: Vec3, offset: number): Vec3 | null {
  const ray = rayAt(viewport, point);
  const t = ray && intersectRayPlane(ray, normal, offset);
  return ray && t !== null ? pointOnRay(ray, t) : null;
}

/** Where `p` draws in the viewport, or null when it is behind the near plane,
 *  the pane has no area, or it projects to nothing finite. A point past the far
 *  plane still projects; `projectDrawn` leaves it out. */
export function projectPoint(p: Vec3, viewport: Viewport3d): Point | null {
  return projectThrough(p, viewProjectionOf(viewport), rectOf(viewport));
}

/** `projectPoint` through a view-projection already worked out, for many points under one camera. */
export function projectThrough(p: Vec3, viewProjection: Mat4, rect: ScreenRect): Point | null {
  if (!(rect.width > 0 && rect.height > 0)) return null;
  const clip = transformPoint4(viewProjection, p);
  // GL's near plane is z = -w. A NaN depth, as planes with no depth between them give, draws nowhere.
  return clip[2] >= -clip[3] ? clipToScreen(clip, rect) : null;
}

/** Where `p` draws in the viewport when the camera draws it at all: as `projectPoint`, and null past the far plane
 *  too, as `projectAabbToScreen` and `projectSegment` clip. */
export function projectDrawn(p: Vec3, viewport: Viewport3d): Point | null {
  return projectDrawnThrough(p, viewProjectionOf(viewport), rectOf(viewport));
}

/** `projectDrawn` through a view-projection already worked out, for many points under one camera. */
export function projectDrawnThrough(p: Vec3, viewProjection: Mat4, rect: ScreenRect): Point | null {
  if (!(rect.width > 0 && rect.height > 0)) return null;
  const clip = transformPoint4(viewProjection, p);
  return inDepth(clip) ? clipToScreen(clip, rect) : null;
}

/** The part of the segment `a`→`b` the camera draws, on screen: clipped at the
 *  near and far planes, as `projectAabbToScreen` clips a box's edges. `null`
 *  when none of it lies between them or the pane has no area. */
export function projectSegment(a: Vec3, b: Vec3, viewport: Viewport3d): { from: Point; to: Point } | null {
  if (!(viewport.width > 0 && viewport.height > 0)) return null;
  const vp = viewProjectionOf(viewport);
  const ca = transformPoint4(vp, a);
  const cb = transformPoint4(vp, b);
  const span = depthSpan(ca, cb);
  if (!span) return null;
  const rect = rectOf(viewport);
  const from = clipToScreen(clipAt(ca, cb, span[0]), rect);
  const to = clipToScreen(clipAt(ca, cb, span[1]), rect);
  return from && to ? { from, to } : null;
}

/** Where a clip-space point already between the planes draws in `rect`, or null when that is not finite. */
function clipToScreen([x, y, , w]: Clip, rect: ScreenRect): Point | null {
  if (!(w > 0)) return null;
  const screen = ndcToScreen({ x: x / w, y: y / w }, rect);
  return Number.isFinite(screen.x) && Number.isFinite(screen.y) ? screen : null;
}
