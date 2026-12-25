import type { DropTarget, LayoutSnap } from '@weasel-js/core';
import { distance2, rectContainsPointHalfOpen, type Rect } from '@weasel-js/geom';
import { keepingPicks } from './snapTraits';

function nearestOf<TPose>(
  targets: DropTarget<TPose>[],
  pointer: { x: number; y: number },
): DropTarget<TPose> | null {
  if (targets.length === 0) return null;
  let best = targets[0];
  let bestD = distance2(best.origin, pointer);
  for (let i = 1; i < targets.length; i++) {
    const d = distance2(targets[i].origin, pointer);
    if (d < bestD) {
      bestD = d;
      best = targets[i];
    }
  }
  return best;
}

/** Snap policy that never picks a target — every drop is rejected, which is
 *  what a free-form container wants. */
export function noSnap<TPose>(): LayoutSnap<TPose> {
  return keepingPicks({ pickTarget: () => null });
}

/** Snap policy that always picks the target closest to the pointer, however
 *  far away it is. */
export function nearestSnap<TPose>(): LayoutSnap<TPose> {
  return keepingPicks({ pickTarget: (targets, pointer) => nearestOf(targets, pointer) });
}

/** Snap policy that picks the closest target, but only within `tolerance`
 *  world units — beyond that the drop is rejected, as is every drop under a
 *  tolerance that is negative or `NaN`. `tolerance` is read once, here. */
export function nearestWithin<TPose>(opts: { tolerance: number }): LayoutSnap<TPose> {
  const { tolerance } = opts;
  const tol2 = tolerance * tolerance;
  return keepingPicks({
    pickTarget(targets, pointer) {
      if (!(tolerance >= 0)) return null;
      const got = nearestOf(targets, pointer);
      if (got === null) return null;
      return distance2(got.origin, pointer) <= tol2 ? got : null;
    },
  });
}

/**
 * Region-aware snap. If the pointer falls inside any target's `hitBounds`,
 * that target wins; otherwise falls back to nearest-origin. Useful for
 * strategies whose targets are area-shaped (gutters, drop-zones, gridded
 * cells) rather than point-shaped.
 *
 * Pointer-in-multiple-bounds order: first match in iteration order wins, so
 * strategies should emit narrower/more-specific targets before broader ones
 * (e.g. row-gutter before tray-corner).
 */
export function containedThenNearest<TPose>(): LayoutSnap<TPose> {
  return keepingPicks({
    pickTarget(targets, pointer) {
      for (const t of targets) {
        if (t.hitBounds && rectContainsPointHalfOpen(t.hitBounds, pointer.x, pointer.y)) return t;
      }
      return nearestOf(targets, pointer);
    },
  });
}

interface CellMeta {
  cellRect: Rect;
}

function isCellMeta(m: unknown): m is CellMeta {
  if (typeof m !== 'object' || m === null || !('cellRect' in m)) return false;
  const { cellRect } = m as { cellRect: unknown };
  return typeof cellRect === 'object' && cellRect !== null;
}

/**
 * Backwards-compatible cell snap. Prefer `containedThenNearest` for new
 * strategies; this variant remains for `tileGrid` and any caller that puts
 * its cell rect in `meta.cellRect` rather than `hitBounds`.
 */
export function cellThenNearest<TPose>(): LayoutSnap<TPose> {
  return keepingPicks({
    pickTarget(targets, pointer) {
      for (const t of targets) {
        if (t.hitBounds && rectContainsPointHalfOpen(t.hitBounds, pointer.x, pointer.y)) return t;
        if (isCellMeta(t.meta) && rectContainsPointHalfOpen(t.meta.cellRect, pointer.x, pointer.y)) return t;
      }
      return nearestOf(targets, pointer);
    },
  });
}
