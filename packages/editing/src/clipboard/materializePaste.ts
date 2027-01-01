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
import type { Op } from '@weasel-js/history';
import type { WorldPoint, NodeId } from '@weasel-js/routing';
import type { ContainerRefusal } from '@weasel-js/core';
import type { ClipboardSnapshot, InsertAdapter, PasteCtx, PasteOmission } from '@weasel-js/core/engine';
import * as coreOps from '@weasel-js/core/ops';
import { nextPaste, type PasteRun } from './pasteRun';

/** Shared paste materialization: the next step of `run` → commitPaste → the op batch
 *  both the in-memory paste and the OS-paste handler dispatch, what it left out, the container that refused it, and the run after it.
 *  `snapshot` is the copy as it was taken, in world, and `key` names it. Returns null
 *  when the adapter can't paste. An empty batch reports a paste that created nothing. */
export function materializePaste<TNode extends { id: string }>(
  adapter: InsertAdapter<TNode>,
  snapshot: ClipboardSnapshot,
  opts: {
    currentSelection: string[];
    dropPoint?: WorldPoint | null;
    /** The run of pastes this one continues, and what names the copy. Absent, the paste starts a run. */
    run?: PasteRun | null;
    key?: unknown;
  },
): { ops: Op[]; newIds: string[]; created: TNode[]; omitted: PasteOmission[]; refusal: ContainerRefusal | null; run: PasteRun } | null {
  const commitPaste = adapter.commitPaste;
  if (!commitPaste) return null;
  const step = adapter.getPasteOffset?.(snapshot) ?? { dx: 0, dy: 0 };
  const { offset, dropPoint, run } = nextPaste(opts.run ?? null, opts.key, step, opts.dropPoint);
  const omitted: PasteOmission[] = [];
  let refusal = null as ContainerRefusal | null;
  const ctx: PasteCtx = {
    ...(dropPoint ? { dropPoint } : {}),
    onOmit: (omission) => omitted.push(omission),
    onRefuse: (by) => { refusal = by; },
  };
  const created = commitPaste.call(adapter, snapshot, offset, ctx);

  const newIds = created.map((o) => o.id);
  const ops: Op[] = newIds.length === 0 ? [] : [
    ...created.map((o) => coreOps.insert({ node: o })),
    coreOps.setSelection({ from: opts.currentSelection as NodeId[], to: newIds as NodeId[] }),
  ];
  return { ops, newIds, created, omitted, refusal, run };
}
