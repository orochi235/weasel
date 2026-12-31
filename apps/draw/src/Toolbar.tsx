import {
  asNodeId, type ClipboardDep, type ClipboardSnapshot, type PlacedPage, useSceneAdapter, snapshotReplacer,
} from '@weasel-js/core';
import type { NodeId, SelectionApi } from '@weasel-js/routing';
import { useDepSource, useOptionalDepRegistry } from '@weasel-js/routing/react';
import {
  type ReactElement,
  type ReactNode,
  useCallback,
  useMemo,
  useState
} from 'react';
import { CommandBar } from './CommandBar';
import type { DrawScene } from './drawDocument';
import { useDebugCommands } from './dev/devRoutes';
import { useFileCommands } from './fileCommands';
import type { PaperSizeKey } from './paperSizes';
import {
  buildWeaselClipboardText, clipboardSnapshotRootIds, useClipboardOps, WEASEL_CLIPBOARD_MIME,
} from '@weasel-js/editing';
import { reportPasteOmissions } from '@weasel-js/editor';
import { clipboardSvgOf } from './clipboardSvg';
import { reportSvgWarnings } from './fileNotices';

export interface ToolbarProps {
  scene: DrawScene;
  selection: SelectionApi;
  /** The shown page's paper size: what New with no size makes while no page is shown. */
  paperSize: PaperSizeKey | null;
  /** Fit the view to the first page, after New or Open replaces the document. */
  showFirstPage: () => void;
  /** Leave the open mode, before New or Open replaces the document. */
  leaveMode: () => void;
  /** The page Export Page writes as SVG or PNG. */
  page: PlacedPage | null;
  filename: string;
  setFilename: (name: string) => void;
  /** The menu bar, drawn first in the row. */
  menus?: ReactNode;
}

export function Toolbar({
  scene, selection,
  paperSize, showFirstPage, leaveMode, page,
  filename, setFilename, menus,
}: ToolbarProps): ReactElement {
  // A paste lands where a draw would: in the entered group, say.
  const deps = useOptionalDepRegistry();
  const pasteInto = useCallback(() => deps?.get('insertInto')?.get() ?? null, [deps]);
  const adapter = useSceneAdapter(scene, { pasteInto });
  // Only its setter is read: a copy re-renders the bar so Paste re-evaluates.
  const [, setClipboardEmpty] = useState(true);
  // `snapshot.items` carry the scene ids at copy time, and `produceFlavors` runs
  // synchronously inside `clipboard.copy()`; a selection export reads the scene
  // when called, so a Cut's delete right after reaches none of it.
  const produceFlavors = useCallback((snapshot: ClipboardSnapshot) => {
    const json = buildWeaselClipboardText(snapshot.items, snapshotReplacer);
    const roots = clipboardSnapshotRootIds(
      snapshot.items as Array<{ id: string; parent: string | null }>,
    );
    const warnings: string[] = [];
    const svg = clipboardSvgOf(scene, roots, json, (w) => warnings.push(w)).then((text) => {
      reportSvgWarnings('Copied', warnings);
      return text;
    });
    return {
      [WEASEL_CLIPBOARD_MIME]: json,
      'image/svg+xml': svg,
      // External design tools sniff text/plain for SVG markup (<metadata>
      // is legal SVG 1.1, ignored by their parsers); the JSON also rides
      // the custom MIME (and cross-tab clipboardData) for lossless paths.
      'text/plain': svg,
    };
  }, [scene]);
  const clipboard = useClipboardOps(adapter, {
    getSelection: () => selection.current as NodeId[],
    onPaste: (ids) => selection.set(ids.map(asNodeId)),
    onPasteOmitted: reportPasteOmissions,
    produceFlavors,
    jsonReplacer: snapshotReplacer,
  });
  // --8<-- [start:clipboard-dep]
  // Published as the `clipboard` dep so Cmd+C / Cmd+X reach the same object
  // the buttons do — `copy` is wrapped rather than passed raw so the Paste
  // button's enabled state updates on the keyboard route too.
  const clipboardDep = useMemo<ClipboardDep>(() => ({
    copy: (ids) => {
      const copied = clipboard.copy(ids);
      setClipboardEmpty(clipboard.isEmpty());
      return copied;
    },
    paste: clipboard.paste,
    isEmpty: clipboard.isEmpty,
  }), [clipboard]);
  useDepSource('clipboard', () => clipboardDep);
  // --8<-- [end:clipboard-dep]
  useDebugCommands();
  useFileCommands({ scene, filename, paperSize, page, selection, setFilename, showFirstPage, leaveMode });

  return <CommandBar menus={menus} />;
}
