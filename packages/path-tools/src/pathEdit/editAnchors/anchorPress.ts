/**
 * What a press on an anchor or control handle grabbed, and what it did to the
 * anchor selection before the drag moved anything.
 */
import type { AnchorScratch, EditAnchorsDep } from '@weasel-js/core';
import { samePolygon, type PolygonPath } from '@weasel-js/geom';

/** Which of an anchor's three grabbable points a press took. */
export type AnchorPart = 'anchor' | 'controlIn' | 'controlOut';

/**
 * Parse an anchor affordance kind — `'anchor:N'` | `'controlIn:N'` |
 * `'controlOut:N'`, where N is the flat anchor index — or `null` when the
 * affordance is not an anchor kind.
 */
export function parseAnchorAffordance(kind: string): { anchorIndex: number; part: AnchorPart } | null {
  const m = kind.match(/^(anchor|controlIn|controlOut):(\d+)$/);
  if (!m) return null;
  return { anchorIndex: parseInt(m[2], 10), part: m[1] as AnchorPart };
}

/**
 * Resolve what a press on `anchorIndex` should leave selected.
 *
 * Shift toggles. A bare press on an anchor that's already part of the
 * selection keeps the selection intact (so the drag moves the whole set);
 * a bare press anywhere else collapses to just that anchor.
 */
export function selectionAfterAnchorPress(
  current: ReadonlySet<number>,
  anchorIndex: number,
  additive: boolean,
): Set<number> {
  if (additive) {
    const next = new Set(current);
    if (next.has(anchorIndex)) next.delete(anchorIndex);
    else next.add(anchorIndex);
    return next;
  }
  if (current.has(anchorIndex) && current.size > 1) return new Set(current);
  return new Set([anchorIndex]);
}

/**
 * What a press drags, the selection updated first, before any move: a handle
 * press drags its anchor's handle; an anchor press selects as
 * {@link selectionAfterAnchorPress} says and drags what it left selected —
 * nothing when Shift took the pressed anchor out of it.
 */
export function draggedByPress(
  dep: EditAnchorsDep,
  press: { anchorIndex: number; part: AnchorPart },
  shift: boolean,
): readonly number[] {
  if (press.part !== 'anchor') return [press.anchorIndex];
  const next = selectionAfterAnchorPress(dep.selectedAnchors, press.anchorIndex, shift);
  dep.setSelectedAnchors(next);
  return next.has(press.anchorIndex) ? [...next] : [];
}

/** The anchor selection and mark held before a press, which an anchor press replaces. */
export interface HeldSelection {
  anchors: ReadonlySet<number>;
  mark: EditAnchorsDep['selectedMark'];
}

/** The selection `dep` holds now, for {@link putBackSelection}. */
export function heldSelection(dep: EditAnchorsDep): HeldSelection {
  return { anchors: new Set(dep.selectedAnchors), mark: dep.selectedMark ?? null };
}

/** Put back the selection an anchor press replaced, as a canceled marquee does. A handle press replaced none. */
export function putBackSelection(dep: EditAnchorsDep, part: AnchorPart, held: HeldSelection): void {
  if (part !== 'anchor') return;
  dep.setSelectedAnchors(held.anchors);
  if (held.mark) dep.setSelectedMark?.(held.mark);
}

/**
 * Whether a press still names the path `editingId` is now: the drag starts at the threshold, some time after the
 * press, and the open path or its numbering can change between. A press on another path, or on this one before it
 * changed, is declined rather than read against the path as it is now. A hit with no anchor scratch (a host's own
 * chrome) is checked only by its index, later.
 */
export function pressStillHolds(payload: unknown, editingId: string, path: PolygonPath): boolean {
  if (!payload || typeof payload !== 'object' || !('targetId' in payload)) return true;
  const press = payload as Partial<Pick<AnchorScratch, 'targetId' | 'pressedPath'>>;
  if (press.targetId !== editingId) return false;
  return !press.pressedPath || samePolygon(press.pressedPath, path);
}
