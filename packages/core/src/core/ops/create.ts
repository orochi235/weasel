import { writeWithRollback } from './writeWithRollback';
import type { Op } from './types';
import { createDeleteOp } from './delete';
import { placeOf, removeKeeping, type PlacedNode } from './cascade';
import { parentOf, resolveSlot, serialSlot, slotFromIndex, type CapturedSiblingSlot, type OrderedReader, type SiblingSlot } from './slot';

interface InsertAdapter<TNode> extends OrderedReader {
  removeNode(id: string): void;
  getParent?(id: string): string | null;
  /** Every id `removeNode` would take with these: read so undo leaves the nodes that were there before. */
  getRemovalClosure?(ids: readonly string[]): readonly string[];
  getNode(id: string): TNode | undefined;
  /** When `index` is supplied, insert at that position; an adapter that
   *  ignores the second arg falls back to its default placement (typically
   *  append-to-end). */
  insertNode(node: TNode, index?: number): void;
}

/** Type alias for ops produced by `createInsertOp`. Carries no extra type info today;
 *  exists so consumers can name the op type when needed. */
export type InsertOp = Op;

/** Arguments to {@link createInsertOp}: the node to insert and where among its siblings. */
export interface InsertArgs<TNode extends { id: string }> {
  node: TNode;
  label?: string;
  /** Sibling ordinal to insert at. Sugar for `slot: { index }` — the weaker
   *  of the two forms, and all a fresh-insert callsite can know. */
  index?: number;
  /** Full slot, anchor included. Produced only by `captureSlot` (via a
   *  delete op's `invert`), and supersedes `index` when present. */
  slot?: SiblingSlot;
  /** Every node to insert, `node` itself included, each at its ordinal among
   *  its own parent's children and ordered so a parent precedes its children.
   *  What a delete's `cascaded` captures, and how its inverse brings the whole
   *  set back; `node` still goes in at `slot`. One already present is skipped. */
  cascaded?: PlacedNode<TNode>[];
  /** The ids the first apply inserted, leaving out entries it skipped as present. Written by `apply`. */
  inserted?: string[];
  /** The nodes already there that removing `node` would now take, its subtree and dependents: what undo leaves.
   *  Written by `apply`. */
  kept?: string[];
}

/** The ids removing `rootIds` takes, read through the adapter: its closure where it has one, else the subtrees. */
function removalIds<TNode>(a: InsertAdapter<TNode>, rootIds: readonly string[]): string[] {
  if (a.getRemovalClosure) return [...a.getRemovalClosure(rootIds)];
  const out = new Set<string>();
  const walk = (id: string): void => {
    if (out.has(id) || !a.getNode(id)) return;
    out.add(id);
    for (const kid of a.getChildren(id)) walk(kid);
  };
  for (const id of rootIds) walk(id);
  return [...out];
}

/** Op: insert `node`, and the rest of `cascaded` with it; inverts to a delete
 *  of `node`. */
export function createInsertOp<TNode extends { id: string }>(args: InsertArgs<TNode>): InsertOp {
  const { node, label, cascaded } = args;
  const slot: CapturedSiblingSlot = args.slot ? serialSlot(args.slot) : slotFromIndex(args.index);
  const self: InsertArgs<TNode> = {
    node, label, slot,
    ...(cascaded ? { cascaded } : {}),
    ...(args.inserted ? { inserted: args.inserted } : {}),
    ...(args.kept ? { kept: args.kept } : {}),
  };
  const op: InsertOp = {
    name: 'insert',
    args: self,
    label,
    apply(adapter) {
      const a = adapter as InsertAdapter<TNode>;
      const insertRoot = (): void => {
        a.insertNode(node, resolveSlot(a.getChildren(slot.parentId === undefined ? parentOf(node) : slot.parentId), slot));
      };
      const inserted: string[] = [];
      if (!cascaded || cascaded.length === 0) {
        insertRoot();
        inserted.push(node.id);
      } else {
        writeWithRollback((onRollback) => {
          // Takes back only what this apply inserted, leaving a node it skipped
          // as present even where the adapter's removal would cascade to it.
          onRollback(() => {
            const ours = new Set(inserted);
            removeKeeping(a, inserted, (id) => !ours.has(id));
          });
          for (const entry of cascaded) {
            if (a.getNode(entry.node.id)) continue;
            if (entry.node.id === node.id) insertRoot();
            else a.insertNode(entry.node, placeOf(a, entry));
            inserted.push(entry.node.id);
          }
        });
      }
      self.inserted = inserted;
      if (inserted.length === 0) {
        delete self.kept;
        return 'noop';
      }
      const ours = new Set(inserted);
      const kept = removalIds(a, [node.id]).filter((id) => !ours.has(id));
      if (kept.length > 0) self.kept = kept;
      else delete self.kept;
      return undefined;
    },
    invert() {
      if (self.inserted?.length === 0) return { label, apply: () => 'noop', invert: () => op };
      return createDeleteOp({
        node, label, slot,
        ...(cascaded ? { cascaded } : {}),
        ...(self.kept ? { keep: self.kept } : {}),
      });
    },
  };
  return op;
}
