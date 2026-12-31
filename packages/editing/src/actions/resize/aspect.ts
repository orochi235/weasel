import { canLockAspect } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { ResizeAnchor } from '@weasel-js/routing';

/** A corner drag's `local` delta put on the diagonal of `drawn`, scaled by
 *  whichever axis it grows the box more on relative to its size, so the
 *  corner keeps up with the cursor on that axis. Null for an edge handle or
 *  a box with no area. */
export function onDiagonal(local: { x: number; y: number }, drawn: Bounds, anchor: ResizeAnchor): { x: number; y: number } | null {
  if (anchor.x === 'free' || anchor.y === 'free' || !canLockAspect(drawn)) return null;
  const dx = anchor.x === 'min' ? drawn.width : -drawn.width;
  const dy = anchor.y === 'min' ? drawn.height : -drawn.height;
  const sx = local.x / dx;
  const sy = local.y / dy;
  const s = Math.abs(sx) >= Math.abs(sy) ? sx : sy;
  return { x: s * dx, y: s * dy };
}
