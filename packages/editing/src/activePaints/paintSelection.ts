import { useCallback } from 'react';
import { useActionsRegistry, type ActionsRegistry, type Scene } from '@weasel-js/core';
import type { ActivePaint } from './activePaints';

/** A fill, a stroke, or both, for the selection to take. */
export type SelectionPaints = { fill?: ActivePaint; stroke?: ActivePaint };

/** Paints the selection with whichever of a fill and a stroke `next` names, as one undo entry named `label`:
 *  the `paintSelection` dep the color actions paint through. */
export type PaintSelection = (next: SelectionPaints, label: string) => void;

/** Paints the selection with each paint `next` names, through the `setFill` and `setStroke` actions. */
export function paintSelectionThrough(actions: ActionsRegistry | null, next: SelectionPaints): void {
  if ('fill' in next) actions?.begin('setFill', { paint: next.fill ?? null })?.end('commit');
  if ('stroke' in next) actions?.begin('setStroke', { paint: next.stroke ?? null })?.end('commit');
}

/** A {@link PaintSelection} over the `<ActionsProvider>` in scope, each call one batch of `scene`'s. */
export function usePaintSelection(scene: Pick<Scene<unknown, string, unknown>, 'batch'>): PaintSelection {
  const actions = useActionsRegistry();
  return useCallback((next, label) => {
    scene.batch(label, () => paintSelectionThrough(actions, next));
  }, [actions, scene]);
}
