import type { ActionDeps } from '@weasel-js/routing';
import { ANCHOR_HIT_BASE_PX } from 'core/device/targets';
import type { EditAnchorsDep } from '../depTypes/editAnchorsDep';
import type { PolygonPath, SegmentHit } from '@weasel-js/geom';
import { drawnSegmentAt } from './drawnSegments';

/** Default screen-pixel reach of a segment. */
export const SEGMENT_HIT_PX = 8;

/** The segment of the path being edited under world point
 *  `(x, y)`, or null off every segment, on an anchor, or with no path in edit
 *  mode. Its reach is the `targets.segmentHitPx` kit setting. */
export function segmentUnder(
  deps: ActionDeps | undefined,
  x: number,
  y: number,
): { dep: EditAnchorsDep; path: PolygonPath; hit: SegmentHit } | null {
  const dep = deps?.editAnchors;
  if (!dep?.editingId) return null;
  const path = dep.getEditablePath(dep.editingId) as PolygonPath | null | undefined;
  if (!path || path.kind !== 'polygon') return null;
  const scale = deps?.view?.get().scale;
  const hit = drawnSegmentAt(path, x, y, {
    anchorTolerancePx: deps?.kitSettings?.get('targets.anchorHitPx') ?? ANCHOR_HIT_BASE_PX,
    tolerancePx: deps?.kitSettings?.get('targets.segmentHitPx') ?? SEGMENT_HIT_PX,
    ...(scale ? { scale } : {}),
  });
  return hit ? { dep, path, hit } : null;
}
