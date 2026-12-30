import { isPolygonPathPose, isRectPose, readsAsPath } from 'core/geometry/autoPoseDescriptor';
import { boundsOfPath, translatePath } from '@weasel-js/geom';

/**
 * How a snap reads and moves a pose that doesn't expose `{x,y}` directly
 * (Path, polygon, etc.): `getOrigin` gives the point a snap strategy rounds,
 * and `translate` moves the pose by the resulting delta.
 */
export interface OriginProjection<TPose> {
  getOrigin: (pose: TPose) => { x: number; y: number };
  translate: (pose: TPose, dx: number, dy: number) => TPose;
}

/** Identity projection for `TPose extends { x; y }`. */
export const RECT_ORIGIN_PROJECTION = {
  getOrigin: (p: { x: number; y: number }): { x: number; y: number } => ({ x: p.x, y: p.y }),
  translate: <T extends { x: number; y: number }>(p: T, dx: number, dy: number): T => ({ ...p, x: p.x + dx, y: p.y + dy }),
};

/** Use drawn bounds for geom paths and top-level coordinates for other poses. */
export const AUTO_ORIGIN_PROJECTION: OriginProjection<unknown> = {
  getOrigin: (p) => {
    if (readsAsPath(p) && (isPolygonPathPose(p) || isRectPose(p))) {
      const b = boundsOfPath(p);
      return { x: b.x, y: b.y };
    }
    const r = p as { x: number; y: number };
    return { x: r.x, y: r.y };
  },
  translate: (p, dx, dy) => {
    if (isPolygonPathPose(p)) return translatePath(p, dx, dy);
    const r = p as { x: number; y: number };
    return { ...r, x: r.x + dx, y: r.y + dy };
  },
};
