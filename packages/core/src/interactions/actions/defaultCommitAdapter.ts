/**
 * Shared scene-backed commit adapter for default actions.
 *
 * Default actions route data/layer/pose/parent mutations through the
 * consumer's `applyOps` commit hook when one is present; when it isn't, they
 * fall back to applying the committed ops directly against the scene through
 * this adapter: the scene's mutators (`core/scene/store/sceneMutators.ts`), the
 * document's poses and nodes, and the selection. Known exclusions from the op
 * factory roster — surfaces the scene doesn't own: `setPath` and `setText`.
 */
import type { ActionDeps } from '@weasel-js/routing';
import type { Op } from 'core/ops/types';
import type { NodeId } from 'core/scene/types';
import { createSetSelectionOp } from 'core/ops/select';
import { documentReads, sceneMutators } from 'core/scene/store/sceneMutators';
import type { Scene } from 'core/scene/types';
import { asNodeId } from 'core/scene/types';
import type { OperandsDep } from './depTypes/operands';

/** The selection reads and writes a commit adapter takes. */
export interface CommitSelectionMethods {
  getSelection: () => readonly NodeId[];
  setSelection: (ids: readonly NodeId[]) => void;
}

/** Build the adapter the default actions commit through when the consumer
 *  supplies no `applyOps` hook of its own. It only builds the adapter (the
 *  scene's readers and mutators) and applies nothing:
 *  `scene.applyBatch(ops, label, defaultCommitAdapter(scene))` applies a batch
 *  through it, as {@link commitOps} does, and so can an `applyOps` hook that
 *  records history of its own. Path and text ops are not covered; those
 *  surfaces belong to their own owners.
 *
 *  Pass `selection` (the edit's operands, through {@link operandMethods}) and
 *  selection reads and writes go through it rather than the scene, so a batch's
 *  selection op lands on what the edit acted on, and a canvas that gates its
 *  selection — `selectable={false}` — gates what these batches select too. */
export function defaultCommitAdapter<TPose>(
  scene: Scene<unknown, string, TPose>,
  selection?: CommitSelectionMethods,
) {
  return {
    ...sceneMutators(scene),
    ...documentReads(scene),
    getSelection: (): string[] => [...(selection ? selection.getSelection() : scene.getSelection())],
    setSelection: (ids: string[]) => {
      if (selection) selection.setSelection(ids.map(asNodeId));
      else scene.setSelection(ids.map(asNodeId));
    },
  };
}

/** `operands`' reads and writes as {@link defaultCommitAdapter} takes them: a
 *  batch's selection op lands on the operands the action read. */
export function operandMethods(operands: OperandsDep | undefined): CommitSelectionMethods | undefined {
  return operands && {
    getSelection: () => [...operands.get()],
    setSelection: (ids) => operands.set(ids),
  };
}

/** Commit `ops` as one undo entry, through the consumer's `applyOps` when
 *  there is one, else straight to the `scene` dep. With `select`, the entry
 *  also hands it to the `operands` dep, so undo restores the operands the
 *  action started from; with nothing to commit, the operands are still set.
 *  Returns whether an entry was committed: false with no ops, no place to
 *  commit them, or a scene that refused them. A consumer's `applyOps` is
 *  taken at its word: `false` from it is a refusal. */
export function commitOps(deps: ActionDeps, ops: Op[], label: string, opts: { select?: readonly string[] } = {}): boolean {
  const { select } = opts;
  // A dispatcher's deps throw on reading a dep the action did not declare: one `select` needs is read
  // outright, and the rest only when present.
  const operands = select !== undefined || 'operands' in deps ? deps.operands : undefined;
  if (select !== undefined && operands) {
    if (ops.length === 0) {
      operands.set(select.map(asNodeId));
      return false;
    }
    ops = [...ops, createSetSelectionOp({ from: operands.get(), to: select.map(asNodeId), label })];
  }
  if (ops.length === 0) return false;
  const applyOps = 'applyOps' in deps ? deps.applyOps : undefined;
  if (applyOps) return applyOps(ops, label) !== false;
  const scene = ('scene' in deps ? deps.scene : undefined) as Scene<unknown, string, unknown> | undefined;
  if (!scene) return false;
  return scene.applyBatch(ops, label, defaultCommitAdapter(scene, operandMethods(operands)));
}

/** The selection change a commit that makes or edits one node puts in its own
 *  undo entry (an `insert` dep's `commit`, an `editAnchors` dep's
 *  `applyEdit`), so undoing it restores the selection from before it. */
export interface CommitSelection {
  /** What was selected before the change began. Undo restores it. */
  from: readonly NodeId[];
  /** Leave the node made or edited selected. Otherwise nothing is left selected. */
  selectNode: boolean;
}

/** The ops a commit of node `id` appends to its batch for `select`: none
 *  without one, else the selection change from `select.from`. */
export function createCommitSelectionOps(select: CommitSelection | undefined, id: string, label?: string): Op[] {
  if (!select) return [];
  return [createSetSelectionOp({ from: select.from, to: select.selectNode ? [asNodeId(id)] : [], ...(label !== undefined ? { label } : {}) })];
}

/** The {@link CommitSelection} that leaves the committed node selected, from
 *  `operands` as they stand; none without operands. */
export function commitSelectionFrom(operands: Pick<OperandsDep, 'get'> | undefined): CommitSelection | undefined {
  return operands ? { from: [...operands.get()], selectNode: true } : undefined;
}
