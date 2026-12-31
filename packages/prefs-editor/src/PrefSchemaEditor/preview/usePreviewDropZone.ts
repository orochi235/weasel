import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { prefDropTargetAt, type PrefDrop } from '@weasel-js/ui';
import { heldDrop, previewDrop, previewMark, previewTarget, sameDrop } from './previewDrop';
import { type SchemaNode, type SchemaRoot, treePathOf } from '@weasel-js/prefs/edit';
import type { DropOutside } from '../structure/StructurePane';

/** How long a drag rests on a rail entry before the preview opens that page. */
const RAIL_OPEN_MS = 500;

export interface PreviewDropZone {
  /** The element the form is drawn in, which a drag is hit-tested against. */
  stage: RefObject<HTMLDivElement | null>;
  /** What the form draws of the drag over it. */
  drop: PrefDrop | null;
  outside: DropOutside;
  /** Set while a drop into the preview is being carried out, which every way of dropping there does in one task. */
  dropping: RefObject<boolean>;
  /** What was selected when a drag opened a rail page, which selects that page's group: a step back from the drop
   *  returns to this and not to the group. */
  beforeOpening: RefObject<readonly string[] | null>;
}

/** The live preview as a place to drop: the form says what is under the pointer, the schema whether it fits there. */
export function usePreviewDropZone({ assetId, schema, selected, maxDepth, pageless = false, locked = false, onOpen, keeps, restore }: {
  /** Names what the preview shows, which a drag's marks and the page it is about to open belong to. */
  assetId: string;
  schema(): SchemaRoot;
  selected(): readonly string[];
  maxDepth?: number;
  /** `holdsPages`'s: the root's own rows are rows of it. */
  pageless?: boolean;
  /** Nothing lands: the schema takes no edit. */
  locked?: boolean;
  /** A drag rested on a rail entry: select these, the group whose page it is, or nothing for the root's.
   *  `first` for the first page the drag opens. */
  onOpen(paths: readonly string[], first: boolean): void;
  /** Whether a drop leaves the selection as it was before the drag. */
  keeps(): boolean;
  /** A drag that opened a page, which selected its group, landed a drop that keeps the selection, or landed none:
   *  select `paths` again. */
  restore(paths: readonly string[]): void;
}): PreviewDropZone {
  const stage = useRef<HTMLDivElement | null>(null);
  const [drop, setDrop] = useState<PrefDrop | null>(null);
  const dropping = useRef(false);
  const beforeOpening = useRef<readonly string[] | null>(null);
  const opening = useRef<{ path: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const stopOpening = () => {
    if (opening.current) clearTimeout(opening.current.timer);
    opening.current = null;
  };
  // What a drag held still drew and was about to open goes with the preview it was over.
  const [seen, setSeen] = useState({ assetId, locked });
  if (seen.assetId !== assetId || seen.locked !== locked) {
    setSeen({ assetId, locked });
    setDrop(null);
  }
  useLayoutEffect(() => () => stopOpening(), [assetId, locked]);
  useLayoutEffect(() => () => { beforeOpening.current = null; }, [assetId]);
  const markAt = (nodes: readonly SchemaNode[], point: { x: number; y: number }) =>
    previewMark((stage.current && prefDropTargetAt(stage.current, point.x, point.y)) || null, nodes);
  const outside: DropOutside = {
    over(nodes, paths, point) {
      const mark = markAt(nodes, point);
      const landing = !locked && mark && previewTarget(schema(), mark, nodes, paths, maxDepth, pageless) !== null ? previewDrop(schema(), mark, nodes, paths) : null;
      const next = landing ?? heldDrop(schema(), nodes, paths);
      setDrop((cur) => (sameDrop(cur, next) ? cur : next));
      // Held on the middle of a rail entry, the drag opens that page, so a row on it can be aimed at.
      if (next?.rail && next.where === 'into') {
        if (opening.current?.path !== next.path) {
          stopOpening();
          const path = next.path;
          opening.current = {
            path,
            timer: setTimeout(() => {
              const page = path === '' ? null : treePathOf(schema(), path);
              if (page === undefined) return;
              const first = beforeOpening.current === null;
              beforeOpening.current ??= selected();
              onOpen(page === null ? [] : [page], first);
            }, RAIL_OPEN_MS),
          };
        }
      } else {
        stopOpening();
      }
      return landing !== null;
    },
    target: (nodes, paths, point) => {
      const target = locked ? null : previewTarget(schema(), markAt(nodes, point), nodes, paths, maxDepth, pageless);
      if (target) {
        dropping.current = true;
        queueMicrotask(() => { dropping.current = false; });
        if (beforeOpening.current !== null && keeps()) restore(beforeOpening.current);
      }
      return target;
    },
    end() {
      stopOpening();
      setDrop(null);
      // Nothing landed, so the drag leaves what it found, whatever a drop does with the selection.
      if (beforeOpening.current !== null && !dropping.current) restore(beforeOpening.current);
      // A preview drag ends before its drop is committed, in the same task.
      queueMicrotask(() => { beforeOpening.current = null; });
    },
  };
  return { stage, drop, outside, dropping, beforeOpening };
}
