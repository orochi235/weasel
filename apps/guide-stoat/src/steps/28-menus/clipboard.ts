import { useCallback, useMemo, useState } from 'react';
import { useSceneAdapter, type ClipboardDep, type PasteOmission, type Scene } from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import { useClipboardOps } from '@weasel-js/editing';
import { reportEachPaste } from '../27-clipboard/clipboard';
import type { StoatData, StoatLayer } from '../27-clipboard/model';

/** Why a paste left a copied node out, in words for the status line. */
const WHY: Record<PasteOmission['reason'], string> = {
  'dependency-not-copied': 'a node it follows was not copied with it',
  'derivation-not-registered': 'this document has no function to compute it with',
  'container-not-pasted': 'its container was left out',
};

/** What a paste that left nodes out tells the status line. A link copied without both its boxes is the usual one:
 *  pasted, it would follow the originals rather than any copy, so the kit leaves it out and says so. */
export function omissionNote(omitted: readonly PasteOmission[]): string {
  const counts = new Map<PasteOmission['reason'], number>();
  for (const { reason } of omitted) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  if (counts.size === 0) return '';
  // Each reason once, and with more than one, how many nodes it left out.
  const why = [...counts].map(([reason, n]) => (counts.size === 1 ? WHY[reason] : `${n} because ${WHY[reason]}`));
  return `Paste left out ${omitted.length}: ${why.join(', ')}`;
}

/** Publishes Stoat's clipboard as the `clipboard` dep, which the kit's Cut, Copy, and Paste actions read and nothing
 *  in the kit provides. Called above both canvases, so they share the one copy.
 *  `onPasted` is told what each paste left out, an empty list when it left out nothing. */
export function useStoatClipboard(
  scene: Scene<StoatData, StoatLayer>,
  onPasted: (omitted: PasteOmission[]) => void,
): void {
  // The group a canvas has entered, read at each paste from the `insertInto` dep, as a canvas's own adapter reads it:
  // the Paste button then lands a copy where Cmd+V does.
  const deps = useDepRegistry();
  const pasteInto = useCallback(() => deps.get('insertInto')?.get() ?? null, [deps]);
  // The scene as the kit's edits reach it. A copy is the adapter's `snapshotSelection`, and a paste its `commitPaste`.
  const adapter = useSceneAdapter(scene, { pasteInto });
  // One report per paste, whether it made something, left something out, or both.
  const reports = reportEachPaste(onPasted);
  // The copy held in memory, written to the system clipboard too, and pasted as one undo entry.
  const clipboard = useClipboardOps(adapter, {
    getSelection: () => [...scene.getSelection()],
    onPaste: reports.onPaste,
    onPasteOmitted: reports.onOmitted,
    // A paste with no `world` param lands by the offset, never at a pointer left over a canvas: the menu bar, the
    // button, and the palette run it from wherever focus is, and a context menu passes the point it opened at.
    getDropPoint: () => null,
  });
  // Only the setter is read: a copy renders Stoat again, so the Paste button asks `enabled` again.
  const [, setCopies] = useState(0);
  const dep = useMemo<ClipboardDep>(() => ({
    copy: (ids) => {
      const copied = clipboard.copy(ids);
      if (copied) setCopies((n) => n + 1);
      return copied;
    },
    paste: clipboard.paste,
    isEmpty: clipboard.isEmpty,
  }), [clipboard]);
  useDepSource('clipboard', () => dep);
}
