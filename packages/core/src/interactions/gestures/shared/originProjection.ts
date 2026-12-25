import { isPathLike } from 'core/geometry/autoPoseDescriptor';
import { boundsOfPath, translatePath, type Path } from '@weasel-js/geom';

/**
 * How a snap reads and moves a pose that doesn't expose `{x,y}` directly
 * (Path, polygon, etc.): `getOrigin` gives the point a snap strategy rounds,
 * and `translate` moves the pose by the resulting delta.
 */
export interface OriginProjection<TPose> {
  getOrigin(pose: TPose): { x: number; y: number };
  translate(pose: TPose, dx: number, dy: number): TPose;
}

/** Identity projection for `TPose extends { x; y }`. */
export const RECT_ORIGIN_PROJECTION: OriginProjection<{ x: number; y: number }> = {
  getOrigin: (p) => ({ x: p.x, y: p.y }),
  translate: (p, dx, dy) => ({ ...p, x: p.x + dx, y: p.y + dy }),
};

/** Whether `p` has numeric top-level `x` and `y`, which a geom `RectPath` has too. */
function hasOrigin(p: unknown): p is { x: number; y: number } {
  if (!p || typeof p !== 'object') return false;
  const r = p as { x?: unknown; y?: unknown };
  return typeof r.x === 'number' && typeof r.y === 'number';
}

/** Per-call dispatch: a pose with numeric top-level `x`/`y` reads and moves
 *  through `RECT_ORIGIN_PROJECTION`, which keeps every other field (a rotation,
 *  a discriminator, a consumer's own); a packed geom polygon, which has none,
 *  through the path helpers. The default for `snap` and the snap strategies,
 *  so consumers with Path TPose don't have to thread `pathOriginProjection`
 *  explicitly. */
export const AUTO_ORIGIN_PROJECTION: OriginProjection<unknown> = {
  getOrigin: (p) => {
    if (!hasOrigin(p) && isPathLike(p)) {
      const b = boundsOfPath(p as Path);
      return { x: b.x, y: b.y };
    }
    const r = p as { x: number; y: number };
    return { x: r.x, y: r.y };
  },
  translate: (p, dx, dy) => {
    if (!hasOrigin(p) && isPathLike(p)) return translatePath(p as Path, dx, dy);
    const r = p as { x: number; y: number };
    return { ...r, x: r.x + dx, y: r.y + dy };
  },
};
