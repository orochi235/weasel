import { useLatest } from '@weasel-js/react';
import { useEffect, useMemo } from 'react';
import type { ContainerEdit } from './regionSync';
import type { EdgeRoute, NodeMove } from './sceneSync';

/** Everything one gesture or layout run changed, as `DiagramView`'s `onEdit`
 *  reports it: what `onMove` and `onEditContainer` heard from it, together. */
export interface DiagramEdit {
  moves: readonly NodeMove[];
  routes: readonly EdgeRoute[];
  containers: readonly ContainerEdit[];
}

interface Batch { moves: NodeMove[]; routes: EdgeRoute[]; containers: ContainerEdit[] }

type OnMove = (moves: readonly NodeMove[], routes: readonly EdgeRoute[]) => void;
type OnEditContainer = (edit: ContainerEdit) => void;

/** `onMove` and `onEditContainer` as the view calls them. With `onEdit` set,
 *  each also gathers its report, and the reports one task makes — a drag that
 *  carries a container's members and moves its box — go to `onEdit` as one
 *  edit once that task is done. */
export function useBatchedEdits(
  onMove: OnMove | undefined,
  onEditContainer: OnEditContainer | undefined,
  onEdit: ((edit: DiagramEdit) => void) | undefined,
): { onMove: OnMove | undefined; onEditContainer: OnEditContainer | undefined } {
  const latest = useLatest({ onMove, onEditContainer, onEdit });
  const batching = onEdit !== undefined;
  const wrapped = useMemo(() => {
    if (!batching) return null;
    let pending: Batch | null = null;
    let closed = false;
    const gather = (): Batch => {
      if (pending !== null) return pending;
      const batch: Batch = { moves: [], routes: [], containers: [] };
      pending = batch;
      // The `onEdit` current when the edit was made, which a re-render before the task ends may replace.
      const onEditNow = latest.current.onEdit;
      queueMicrotask(() => {
        if (pending !== batch) return;
        pending = null;
        onEditNow?.(batch);
      });
      return batch;
    };
    // Gathered before the host hears it: its callback may synchronously swap `onEdit` or unmount the view.
    const report = (add: (batch: Batch) => void, tell: () => void) => {
      if (!closed) add(gather());
      tell();
    };
    return {
      open: () => { closed = false; },
      close: () => {
        closed = true;
        pending = null;
      },
      reports: {
        onMove: (moves: readonly NodeMove[], routes: readonly EdgeRoute[]) => report((batch) => {
          batch.moves.push(...moves);
          batch.routes.push(...routes);
        }, () => latest.current.onMove?.(moves, routes)),
        onEditContainer: (edit: ContainerEdit) =>
          report((batch) => batch.containers.push(edit), () => latest.current.onEditContainer?.(edit)),
      },
    };
  }, [batching, latest]);
  // A batch still queued when the view unmounts, or stops batching, is dropped, and a gesture still reporting
  // opens no other. StrictMode runs the cleanup and then the effect again on the same reports.
  useEffect(() => {
    wrapped?.open();
    return () => wrapped?.close();
  }, [wrapped]);
  return wrapped?.reports ?? { onMove, onEditContainer };
}
