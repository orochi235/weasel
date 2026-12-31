import { useCallback, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import type { NodeId } from '@weasel-js/core';
import { dispatchApplyBatch, dwarn } from '@weasel-js/core';
import type { ClipboardSnapshot, InsertAdapter, PasteOmission } from '@weasel-js/core/engine';
import { reportRefusal, type WorldPoint } from '@weasel-js/routing';
import { materializePaste } from './materializePaste';
import { pasteKeyOfWireText, pasteRunCell } from './pasteRun';
import { buildWeaselClipboardText, WEASEL_CLIPBOARD_MIME } from './wireFormat';
import { defaultFlavors, type ClipboardFlavors } from './osClipboard';
import { useClipboard } from './useClipboard';

export type { ClipboardFlavors } from './osClipboard';

/** Options for `useClipboardOps`. */
export interface UseClipboardOpsOptions {
  /** How the hook reads "current selection" for copy. The kit doesn't assume
   *  a global selection store; each consumer wires this. */
  getSelection: () => NodeId[];
  /** Called after a successful paste with the ids of the newly inserted objects
   *  and the copied nodes it left out, an empty list when it left out none. */
  onPaste?: (newIds: NodeId[], omitted: PasteOmission[]) => void;
  /** Called when a paste left copied nodes out, with each one and the reason
   *  — an edge whose endpoints were not copied with it, say. Also called for
   *  a paste that made nothing. */
  onPasteOmitted?: (omitted: PasteOmission[]) => void;
  /** Label for the history entry produced by paste. Default 'Paste'. */
  pasteLabel?: string;
  /** Pulled once per paste() call. When non-null, threaded to commitPaste
   *  as `ctx.dropPoint`; adapters typically use it as the cluster origin
   *  (ignoring `offset`). When it is omitted or answers null, the paste
   *  falls back to the cascade offset; `useClipboard` defaults it to the
   *  pointer's world position. */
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
  // Every paste places the copy as it was taken, in world, one step on from the last paste of it that made something,
  // through this hook or Cmd+V: the run is the document's (`pasteRunCell`), and names the copy by its content.
  const copyKey = useRef<unknown>(null);
  const omittedLast = useRef<PasteOmission[]>([]);
  const copy = useCallback((ids: readonly string[]) => {
    const a = live.current.adapter;
    const items = a.snapshotSelection ? a.snapshotSelection.call(a, [...ids]).items : null;
    // A new copy starts the run over, for Cmd+V's pastes of it as much as for this hook's.
    if (items && items.length > 0) pasteRunCell(a).run = null;
    return items;
  }, [live]);
  const paste = useCallback((items: readonly unknown[], at: { dropPoint?: WorldPoint }) => {
    const { adapter: a, getSelection: selected, onPasteOmitted: omitted, pasteLabel: label } = live.current;
    const cell = pasteRunCell(a);
    const result = materializePaste(a, { items: [...items] }, {
      currentSelection: selected(),
      dropPoint: at.dropPoint,
      run: cell.run,
      key: copyKey.current,
    });
    if (result?.refusal) reportRefusal({ action: { id: 'clipboard.paste', label }, reason: result.refusal.reason });
    if (!result || result.ops.length === 0 || !dispatchApplyBatch(a, result.ops, label)) {
      omitted?.(result?.omitted ?? []);
      return null;
    }
    cell.run = result.run;
    if (result.omitted.length > 0) omitted?.(result.omitted);
    omittedLast.current = result.omitted;
    return { ids: result.newIds, items };
  }, [live]);
  return useClipboard<unknown>({
    getSelection,
    copy,
    paste,
    ...(onPaste ? { onPaste: (ids: string[]) => onPaste(ids as NodeId[], omittedLast.current) } : {}),
    ...(getDropPoint ? { getDropPoint } : {}),
    produceFlavors: ({ items }) => {
      copyKey.current = items;
      if (produceFlavors) {
        try {
          copyKey.current = pasteKeyOfWireText(buildWeaselClipboardText([...items], jsonReplacer));
        } catch {
          // A copy JSON cannot write is named by its items.
        }
        return produceFlavors({ items: [...items] });
      }
      try {
        const flavors = defaultFlavors(items, jsonReplacer);
        copyKey.current = pasteKeyOfWireText(flavors[WEASEL_CLIPBOARD_MIME]);
        return flavors;
      } catch (err) {
        dwarn('clipboard', `default flavors threw — skipping OS write: ${String(err)}`);
        return {};
      }
    },
  });
}
