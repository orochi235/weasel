/**
 * Shared paste materialization — the one place the paste recipe lives:
 * the run's next step → `commitPaste` → the op batch (InsertOps parents-first +
 * a SetSelectionOp). Both `useClipboardOps.paste` (in-memory paste) and the
 * kit weasel-JSON content handler (OS-clipboard paste) dispatch exactly this
 * batch, so the two arrival paths stay indistinguishable in history.
 *
 * Pure: no dispatching here — callers own how the ops are applied
 * (`dispatchApplyBatch` vs `IngestCtx.applyOps`) and keeping the
 * `PasteRun` this answers, which they commit only when the paste made something.
 */
import type { Op, NodeId } from '@weasel-js/core';
import type { WorldPoint } from '@weasel-js/routing';
import type { ClipboardSnapshot, InsertAdapter, PasteCtx, PasteOmission } from '@weasel-js/core/engine';
import * as coreOps from '@weasel-js/core/ops';
import { nextPaste, type PasteRun } from './pasteRun';

/** Shared paste materialization: the next step of `run` → commitPaste → the op batch
 *  both the in-memory paste and the OS-paste handler dispatch, what it left out, and the run after it.
 *  `snapshot` is the copy as it was taken, in world, and `key` names it. Returns null
 *  when the adapter can't paste or nothing was created. */
export function materializePaste<TNode extends { id: string }>(
  adapter: InsertAdapter<TNode>,
  snapshot: ClipboardSnapshot,
  opts: {
    currentSelection: string[];
    dropPoint?: WorldPoint | null;
    /** The run of pastes this one continues, and what names the copy. Absent, the paste starts a run. */
    run?: PasteRun | null;
    key?: unknown;
    /** Told what the paste left out and why, when it left anything out —
     *  including a paste that made nothing. */
    onOmitted?: (omitted: PasteOmission[]) => void;
    /** Ask the adapter what it leaves out without an `onOmitted` to tell. With neither, `omitted` comes back empty. */
    collectOmitted?: boolean;
  },
): { ops: Op[]; newIds: string[]; created: TNode[]; omitted: PasteOmission[]; run: PasteRun } | null {
  const commitPaste = adapter.commitPaste;
  if (!commitPaste) return null;
  const step = adapter.getPasteOffset?.(snapshot) ?? { dx: 0, dy: 0 };
  const { offset, dropPoint, run } = nextPaste(opts.run ?? null, opts.key, step, opts.dropPoint);
  const omitted: PasteOmission[] = [];
  const ctx: PasteCtx = {
    ...(dropPoint ? { dropPoint } : {}),
    ...(opts.onOmitted || opts.collectOmitted ? { onOmit: (omission: PasteOmission) => omitted.push(omission) } : {}),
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
  return { ops, newIds, created, omitted, run };
}
