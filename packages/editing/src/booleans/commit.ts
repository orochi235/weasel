import type { Path } from '@weasel-js/geom';
import { locateChild, dispatchApplyBatch } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { NodeId } from '@weasel-js/routing';
import type { BooleanEntry, BooleanOp, BooleansAdapter, BooleanPreviewPiece } from './booleans';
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

/** One path to mint: the id of the source it stands in for, and the op it
 *  is recorded as made by. */
export interface BooleanCommitPiece {
  path: Path;
  sourceId: NodeId;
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
  pieces: readonly (BooleanPreviewPiece & Pick<BooleanCommitPiece, 'producedBy'>)[],
  label: string,
): string[] | null {
  const indices = new Map(entries.map((entry, index) => [entry.id, index]));
  const pieceIndices = pieces.map((piece) => indices.get(piece.sourceId));
  if (pieceIndices.some((index) => index === undefined)) return null;
  const slots = entries.map((entry) => locateChild(adapter, entry.id) ?? undefined);
  const made = pieces.map((piece, i) => {
    const index = pieceIndices[i]!;
    const entry = entries[index]!;
    return { node: adapter.createPathNode(piece.path, piece.producedBy, entry.id, piece.paint), index };
  });
  const newNodes = made.map((m) => m.node);
  const offsets = new Map<number, number>();
  const ops: Op[] = [];
  const topFirst = [...made].sort((a, b) => (slots[b.index]?.index ?? -1) - (slots[a.index]?.index ?? -1));
  for (const { node, index } of topFirst) {
    const home = slots[index];
    if (!home) {
      ops.push(coreOps.insert({ node }));
      continue;
    }
    const offset = offsets.get(index) ?? 0;
    ops.push(coreOps.insert({ node, slot: { index: home.index + offset, before: entries[index]!.id } }));
    offsets.set(index, offset + 1);
  }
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
  // The selection just before the commit, which undo restores.
  const sel = [...adapter.getSelection()] as NodeId[];
  ops.push(coreOps.setSelection({ from: sel, to: newNodes.map((n) => n.id as NodeId) }));
  if (!dispatchApplyBatch(adapter, ops, label)) return null;
  return newNodes.map((n) => n.id);
}
