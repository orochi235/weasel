import { useCallback, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import type { NodeId } from '@weasel-js/core';
import { dispatchApplyBatch } from '@weasel-js/core';
import type { ClipboardSnapshot, InsertAdapter, PasteOmission } from '@weasel-js/core/engine';
import type { WorldPoint } from '@weasel-js/routing';
import { materializePaste } from './materializePaste';
import type { ClipboardFlavors } from './osClipboard';
import { useClipboard } from './useClipboard';

export type { ClipboardFlavors } from './osClipboard';

/** Options for `useClipboardOps`. */
export interface UseClipboardOpsOptions {
  /** How the hook reads "current selection" for copy. The kit doesn't assume
   *  a global selection store; each consumer wires this. */
  getSelection: () => NodeId[];
  /** Called after a successful paste with the ids of the newly inserted objects. */
  onPaste?: (newIds: NodeId[]) => void;
  /** Called when a paste left copied nodes out, with each one and the reason
   *  — an edge whose endpoints were not copied with it, say. Also called for
   *  a paste that made nothing. */
  onPasteOmitted?: (omitted: PasteOmission[]) => void;
  /** Label for the history entry produced by paste. Default 'Paste'. */
  pasteLabel?: string;
  /** Pulled once per paste() call. When non-null, threaded to commitPaste
   *  as `ctx.dropPoint`; adapters typically use it as the cluster origin
   *  (ignoring `offset`). When null/undefined, the hook falls back to the
   *  existing cascade-offset behavior. */
  getDropPoint?: () => WorldPoint | null;
  /** Produce the OS-clipboard flavor map for a copied snapshot. Keys are MIME
   *  types, values the serialized payload. The kit default emits
   *  `application/x-weasel-clipboard+json` plus `text/plain` carrying the
   *  same JSON. Apps override to add richer flavors (e.g. real SVG) or to
   *  replace the text flavor. Return an empty object to skip the OS write
   *  entirely. A value may be a promise — an SVG flavor waiting on
   *  `warmSvg`, say: the write is still issued inside the copy gesture and
   *  the clipboard takes the text when it resolves. The producer itself runs
   *  synchronously, so it reads the selection as it stood at the copy. */
  produceFlavors?: (snapshot: ClipboardSnapshot) => ClipboardFlavors;
  /** Replacer for the kit-default JSON flavor (typed arrays etc.). Ignored
   *  when `produceFlavors` is supplied. */
  jsonReplacer?: (key: string, value: unknown) => unknown;
}

/** Return shape of `useClipboardOps`: imperative `copy`, `paste`, and `isEmpty` functions. */
export interface UseClipboardOpsReturn {
  /** Copies `ids`, or the selection when no ids are given, and says whether anything was copied. */
  copy(ids?: readonly string[]): boolean;
  /** Paste at `at` when given; otherwise at the drop point, else the cascade offset. */
  paste(at?: WorldPoint): void;
  isEmpty(): boolean;
}

/** `useClipboard` over `InsertAdapter.snapshotSelection` / `commitPaste`, each paste one undoable op batch. */
export function useClipboardOps<TNode extends { id: string }>(
  adapter: InsertAdapter<TNode>,
  options: UseClipboardOpsOptions,
): UseClipboardOpsReturn {
  const { getSelection, onPaste, onPasteOmitted, pasteLabel = 'Paste', getDropPoint, produceFlavors, jsonReplacer } = options;
  const live = useLatest({ adapter, getSelection, onPasteOmitted, pasteLabel });
  // A paste the adapter could not snapshot yet: its ids, and the created nodes handed back in their place.
  const unread = useRef<{ ids: string[]; created: readonly unknown[] } | null>(null);
  const copy = useCallback((ids: readonly string[]) => {
    const snap = live.current.adapter.snapshotSelection;
    return snap ? snap.call(live.current.adapter, [...ids]).items : null;
  }, [live]);
  const paste = useCallback((items: readonly unknown[], at: { dropPoint?: WorldPoint }) => {
    const { adapter: a, getSelection: selected, onPasteOmitted: omitted, pasteLabel: label } = live.current;
    const source = flushedSnapshot(a, unread.current, items) ?? items;
    unread.current = null;
    const result = materializePaste(a, { items: [...source] }, {
      currentSelection: selected(),
      dropPoint: at.dropPoint,
      onOmitted: omitted,
    });
    if (!result) return null;
    dispatchApplyBatch(a, result.ops, label);
    // A snapshot captures roots in world, as a copy does; a created node's pose is local to the page or container
    // it landed in. A React-state adapter has not flushed the insert yet, so its created nodes stand in until the
    // next paste snapshots them again.
    const again = a.snapshotSelection?.call(a, [...result.newIds]).items ?? [];
    if (again.length > 0) return { ids: result.newIds, items: again };
    unread.current = { ids: result.newIds, created: result.created };
    return { ids: result.newIds, items: result.created };
  }, [live]);
  return useClipboard<unknown>({
    getSelection,
    copy,
    paste,
    ...(onPaste ? { onPaste: (ids: string[]) => onPaste(ids as NodeId[]) } : {}),
    ...(getDropPoint ? { getDropPoint } : {}),
    ...(produceFlavors ? { produceFlavors: ({ items }) => produceFlavors({ items: [...items] }) } : {}),
    ...(jsonReplacer ? { jsonReplacer } : {}),
  });
}

/** The world-space snapshot of the paste `unread` names, now that the adapter holds it, when `items` are still the
 *  created nodes that paste handed back; else `null`. */
function flushedSnapshot<TNode extends { id: string }>(
  adapter: InsertAdapter<TNode>,
  unread: { ids: string[]; created: readonly unknown[] } | null,
  items: readonly unknown[],
): readonly unknown[] | null {
  if (unread === null || unread.created !== items) return null;
  const now = adapter.snapshotSelection?.call(adapter, [...unread.ids]).items ?? [];
  return now.length > 0 ? now : null;
}
