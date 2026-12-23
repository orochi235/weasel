/**
 * Shared paste materialization — the one place the paste recipe lives:
 * offset policy → `commitPaste` → the op batch (InsertOps parents-first +
 * a SetSelectionOp). Both `useClipboardOps.paste` (in-memory paste) and the
 * kit weasel-JSON content handler (OS-clipboard paste) dispatch exactly this
 * batch, so the two arrival paths stay indistinguishable in history.
 *
 * Pure: no dispatching here — callers own how the ops are applied
 * (`dispatchApplyBatch` vs `IngestCtx.applyOps`) and any post-paste
 * bookkeeping (the hook's cascade re-snapshot, the handler's selection set).
 */
import type { Op, NodeId } from '@weasel-js/core';
import type { WorldPoint } from '@weasel-js/routing';
import type { ClipboardSnapshot, InsertAdapter, PasteCtx, PasteOmission } from '@weasel-js/core/engine';
import * as coreOps from '@weasel-js/core/ops';

/** Shared paste materialization: offset policy → commitPaste → the op batch
 *  both the in-memory paste and the OS-paste handler dispatch. Returns null
 *  when the adapter can't paste or nothing was created. */
export function materializePaste<TNode extends { id: string }>(
  adapter: InsertAdapter<TNode>,
  snapshot: ClipboardSnapshot,
  opts: {
    currentSelection: string[];
    dropPoint?: WorldPoint | null;
    /** Told what the paste left out and why, when it left anything out —
     *  including a paste that made nothing. */
    onOmitted?: (omitted: PasteOmission[]) => void;
  },
): { ops: Op[]; newIds: string[]; created: TNode[] } | null {
  const commitPaste = adapter.commitPaste;
  if (!commitPaste) return null;
  const offset = adapter.getPasteOffset?.(snapshot) ?? { dx: 0, dy: 0 };
  const omitted: PasteOmission[] = [];
  const ctx: PasteCtx = {
    ...(opts.dropPoint != null ? { dropPoint: opts.dropPoint } : {}),
    ...(opts.onOmitted ? { onOmit: (omission: PasteOmission) => omitted.push(omission) } : {}),
  };
  const created = commitPaste.call(
    adapter, snapshot, offset, Object.keys(ctx).length > 0 ? ctx : undefined,
  );
  if (omitted.length > 0) opts.onOmitted?.(omitted);
  if (created.length === 0) return null;
  const newIds = created.map((o) => o.id);
  const ops: Op[] = [
    ...created.map((o) => coreOps.insert({ node: o })),
    coreOps.setSelection({ from: opts.currentSelection as NodeId[], to: newIds as NodeId[] }),
  ];
  return { ops, newIds, created };
}

/** What a paste leaves for the next paste of the same copy to step on from: the world-space snapshot of the nodes
 *  it made, or, while the adapter has not flushed them (a React-state adapter), the created nodes standing in, whose
 *  poses are local to the page or container they landed in, until the next paste reads `ids` again. */
export interface PastedRun {
  readonly ids: readonly string[];
  readonly items: readonly unknown[];
  readonly read: boolean;
}

/** The {@link PastedRun} a paste's `result` leaves on `adapter`. */
export function rememberPaste<TNode extends { id: string }>(
  adapter: InsertAdapter<TNode>,
  result: { newIds: string[]; created: TNode[] },
): PastedRun {
  const again = adapter.snapshotSelection?.call(adapter, [...result.newIds]).items ?? [];
  return again.length > 0
    ? { ids: result.newIds, items: again, read: true }
    : { ids: result.newIds, items: result.created, read: false };
}

/** What a paste stepping on from `run` copies: its world-space snapshot, read again now when the paste that left it
 *  could not read one, else the stand-ins it kept. */
export function pasteAgainSource<TNode extends { id: string }>(
  adapter: InsertAdapter<TNode>,
  run: PastedRun,
): readonly unknown[] {
  if (run.read) return run.items;
  const now = adapter.snapshotSelection?.call(adapter, [...run.ids]).items ?? [];
  return now.length > 0 ? now : run.items;
}
