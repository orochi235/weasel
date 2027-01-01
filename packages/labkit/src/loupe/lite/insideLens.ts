import type { LoupePoint } from '@weasel-js/loupe';
import { useLatest } from '@weasel-js/react';
import { type RefObject, useCallback } from 'react';
import { squareRadiusOf } from './LoupeBubble';
import type { LoupeLens } from './types';

/** One corner of a lens, by the way it lies from the lens's center. */
export interface LensCorner {
  x: -1 | 1;
  y: -1 | 1;
}

/** The radii a lens is rounded by at one corner, or null where that is not known. */
export type LensCornerRadius = (corner: LensCorner) => LoupePoint | null;

const CORNERS: readonly LensCorner[] = [
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: 1, y: 1 },
];

/** Whether a host point falls inside the lens as drawn: the ellipse a round one is clipped to, or a square one's box
 *  with each corner rounded by what `radiusAt` answers for it. */
function insideLens(
  lens: LoupeLens,
  p: LoupePoint,
  radiusAt: (corner: LensCorner) => LoupePoint,
): boolean {
  const dx = Math.abs(p.x - lens.center.x);
  const dy = Math.abs(p.y - lens.center.y);
  const hw = lens.width / 2;
  const hh = lens.height / 2;
  if (lens.shape === 'circle') return (dx / hw) ** 2 + (dy / hh) ** 2 <= 1;
  if (dx > hw || dy > hh) return false;
  for (const corner of CORNERS) {
    const r = radiusAt(corner);
    const cx = (p.x - lens.center.x) * corner.x - hw + r.x;
    const cy = (p.y - lens.center.y) * corner.y - hh + r.y;
    if (cx > 0 && cy > 0 && (cx / r.x) ** 2 + (cy / r.y) ** 2 > 1) return false;
  }
  return true;
}

/** Whether a host point falls inside the lens as last drawn. Stable. */
export function useInLens(
  lensRef: { readonly current: LoupeLens },
  hostRefRef: { readonly current: RefObject<HTMLElement | null> },
  cornerRadius: LensCornerRadius | undefined,
): (p: LoupePoint) => boolean {
  const cornerRef = useLatest(cornerRadius);
  return useCallback(
    (p) => {
      const lens = lensRef.current;
      let fallback: LoupePoint | undefined;
      return insideLens(lens, p, (corner) => {
        const drawn = cornerRef.current?.(corner);
        if (drawn) return drawn;
        if (!fallback) {
          const own = squareRadiusOf(hostRefRef.current.current);
          const r = Math.min(own, lens.width / 2, lens.height / 2);
          fallback = { x: r, y: r };
        }
        return fallback;
      });
    },
    [lensRef, hostRefRef, cornerRef],
  );
}
