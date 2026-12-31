/**
 * The anchor selection change an `editAnchors` dep's `applyEdit` puts in the
 * edit's own undo entry, so undo and redo bring back the selection that numbers
 * the anchors of the path they bring back.
 */
import type { Op } from '@weasel-js/history';
import type { PathEditState } from './pathEditState';

/** The part of a `PathEditState` the op reads and writes. */
export type AnchorSelectionHolder = Pick<PathEditState, 'getEditingId' | 'getSelectedAnchors' | 'setSelectedAnchors' | 'setSelectedMark'>;

/**
 * An op setting the anchor selection of node `id`'s path edit from `from` to
 * `to`, in `holder()`, the state as it is when the op applies. It changes
 * nothing while path edit is on another node or off, and it is left out of
 * an entry whose first apply changed nothing, so an edit that keeps the
 * selection still coalesces. Unnamed: the selection is transient, and a
 * persisted history drops it.
 */
export function createSetAnchorSelectionOp(
  holder: () => AnchorSelectionHolder,
  id: string,
  from: readonly number[],
  to: readonly number[],
  label?: string,
): Op {
  return {
    label,
    elideNoop: true,
    apply() {
      const live = holder();
      if (live.getEditingId() !== id) return false;
      const now = live.getSelectedAnchors();
      if (now.size === to.length && to.every((i) => now.has(i))) return false;
      if (to.length > 0) live.setSelectedMark(null);
      live.setSelectedAnchors(new Set(to));
      return undefined;
    },
    invert: () => createSetAnchorSelectionOp(holder, id, to, from, label),
  };
}
