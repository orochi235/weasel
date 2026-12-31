import type { Path } from '@weasel-js/geom';
import { locateChild, dispatchApplyBatch } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { NodeId } from '@weasel-js/routing';
import type { BooleanEntry, BooleanOp, BooleansAdapter, BooleanZOrder } from './booleans';
import { placementOps } from './placement';
import * as coreOps from '@weasel-js/core/ops';

/**
 * How an edit that replaces nodes commits its ops: through `applyOps`, or, without it, by applying them to the
 * adapter itself (`applyOpsTo`), outside any history, which calls `insertNode`, `removeNode`, and `setSelection`.
 * An adapter may have both.
 */
export type NodeReplaceCommit =
  | {
    applyOps(ops: Op[], label?: string): void | boolean;
    setSelection?(ids: NodeId[]): void;
    insertNode?(node: { id: string }, index?: number): void;
    removeNode?(id: string): void;
  }
  | {
    applyOps?(ops: Op[], label?: string): void | boolean;
    setSelection(ids: NodeId[]): void;
    insertNode(node: { id: string }, index?: number): void;
    removeNode(id: string): void;
  };

/** One path to mint: the index of the source it stands in for, and the op it
 *  is recorded as made by. */
export interface BooleanCommitPiece {
  path: Path;
  source: number;
  producedBy: BooleanOp;
}

/**
 * Replace every entry with `pieces` as one undoable batch, and select what
 * was made. Each piece is minted from its own source, wears the paint a stroke
 * folded into that source left it, and takes its slot. Returns the new ids.
 */
export function commitPieces(
  adapter: BooleansAdapter,
  entries: readonly BooleanEntry[],
  pieces: readonly BooleanCommitPiece[],
  label: string,
): string[] | null {
  // Every source's slot, read before the scene is mutated.
  const slots: (BooleanZOrder | undefined)[] =
    entries.map((e) => locateChild(adapter, e.id) ?? undefined);
  const made = pieces.map((piece) => {
    const { id, operand } = entries[piece.source]!;
    return { node: adapter.createPathNode(piece.path, piece.producedBy, id, operand.paint), slot: slots[piece.source] };
  });
  const newNodes = made.map((m) => m.node);
  const ops: Op[] = [];
  // Capture the full node so the delete's `invert()` (an insert) restores
  // every field on undo. The index is -1 for a source its parent does not list.
  const captured = entries.map((e, i) => ({
    node: adapter.getNode(e.id) ?? { id: e.id },
    index: slots[i]?.index ?? -1,
  }));
  // Order by index DESC so reverse-then-invert (history's undo path)
  // re-inserts ASC — each splice lands on a correctly-sized array
  // instead of clamping high indices to a still-growing length.
  captured.sort((a, b) => b.index - a.index);
  for (const { node, index } of captured) ops.push(coreOps.delete({ node, index }));
  for (const n of newNodes) ops.push(coreOps.insert({ node: n }));
  ops.push(...placementOps(made.map((m) => ({ id: m.node.id, slot: m.slot })), slots));
  // The selection just before the commit, which undo restores.
  const sel = [...adapter.getSelection()] as NodeId[];
  ops.push(coreOps.setSelection({ from: sel, to: newNodes.map((n) => n.id as NodeId) }));
  if (!dispatchApplyBatch(adapter, ops, label)) return null;
  return newNodes.map((n) => n.id);
}
