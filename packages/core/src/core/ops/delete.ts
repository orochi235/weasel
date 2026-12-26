import type { Op } from './types';
import { createInsertOp } from './create';
import { captureCascade, removeKeeping, treeParent, type CascadeAdapter, type PlacedNode } from './cascade';
import { captureSlot, parentOf, serialSlot, slotFromIndex, type CapturedSiblingSlot, type SiblingSlot } from './slot';

export type { PlacedNode } from './cascade';

type DeleteAdapter<TNode> = CascadeAdapter<TNode>;

/** Arguments to {@link createDeleteOp}: the node to remove, plus what undo needs to put it back. */
export interface DeleteArgs<TNode extends { id: string }> {
  node: TNode;
  label?: string;
  /** Sibling ordinal the node occupies at the moment of delete. Sugar for
   *  `slot: { index }`, and only a seed: `apply` re-observes the node's full
   *  slot through the adapter, and that supersedes this. */
  index?: number;
  /** Full slot, anchor included. Written by `apply`; supersedes `index`. */
  slot?: SiblingSlot;
  /** Everything `removeNode` takes, `node` itself included — its subtree, and
   *  whatever else the adapter cascades. Ordered so a node's parent precedes
   *  it, which is the order they have to be re-inserted in. Captured on apply;
   *  mirrored into the serialized args so a rebuilt op can invert without
   *  having run. */
  cascaded?: PlacedNode<TNode>[];
  /** Ids `removeNode` takes with `node` that the delete leaves, put back at their slots once it has run: an insert's
   *  inverse names the nodes that were there before the insert, such as a dependent that named the inserted node
   *  ahead of it. */
  keep?: readonly string[];
}

/** Adapters whose `getNode` has answered for a node a delete captured. Such an adapter answers for what it holds, so
 *  its `null` for a node means the node is gone. */
const answering = new WeakSet<object>();

function answeredForCaptured(a: object): void {
  answering.add(a);
}

/** Whether `a`'s `getNode` answering null means it holds no such node: it reads its cascade, or has answered for a
 *  node a delete captured. */
function answersForWhatItHolds(a: DeleteAdapter<unknown>): boolean {
  return a.getRemovalClosure !== undefined || answering.has(a);
}

/** Op: remove `node` and everything the adapter cascades with it; inverts to a
 *  re-insert of the whole set at its captured slots. On an adapter that answers
 *  for what it holds — one that reads its cascade (`getRemovalClosure`), or
 *  whose `getNode` has answered for a node a delete captured — and no longer
 *  holds the node, as when an earlier op's cascade took it, it removes nothing
 *  and undoes to nothing. */
export function createDeleteOp<TNode extends { id: string }>(args: DeleteArgs<TNode>): Op {
  const { label } = args;
  let node = args.node;
  let slot: SiblingSlot = args.slot ? serialSlot(args.slot) : slotFromIndex(args.index);
  const keep = new Set(args.keep);
  const argsForSerial: DeleteArgs<TNode> = { node, label, slot, cascaded: args.cascaded, ...(args.keep ? { keep: args.keep } : {}) };
  let captured: PlacedNode<TNode>[] = args.cascaded ?? [];
  let gone = false;
  const self: Op = {
    name: 'delete',
    args: argsForSerial,
    label,
    elideNoop: true,
    apply(adapter) {
      const a = adapter as DeleteAdapter<TNode>;
      // A bare adapter's `getNode` may know nothing of a node it can remove,
      // so its silence counts only once it has answered for one.
      gone = answersForWhatItHolds(a) && a.getNode(node.id) == null;
      if (gone) return 'noop';
      captured = captureCascade(a, [node.id]);
      if (captured.some((e) => e.node.id === node.id)) answeredForCaptured(a);
      if (keep.size > 0) captured = captured.filter((e) => !keep.has(e.node.id));
      argsForSerial.cascaded = captured;
      // Undo puts back what was removed, not the copy the op was built from.
      const live = captured.find((e) => e.node.id === node.id)?.node;
      if (live) {
        node = live;
        argsForSerial.node = live;
      }
      const parentId = treeParent(a, node);
      const observed = captureSlot(a, parentId, node.id);
      if (observed) {
        const capturedSlot: CapturedSiblingSlot =
          parentId === parentOf(node) ? observed : { ...observed, parentId };
        slot = argsForSerial.slot = capturedSlot;
      }
      if (keep.size === 0) a.removeNode(node.id);
      else removeKeeping(a, [node.id], (id) => keep.has(id));
      return undefined;
    },
    invert() {
      if (gone) return { label, apply: () => 'noop', invert: () => self };
      // The root's own placement keeps the anchor-bearing slot; every other
      // detach root carries an anchor of its own in `captured`.
      return createInsertOp<TNode>({
        node, label, slot,
        ...(captured.length > 0 ? { cascaded: captured } : {}),
      });
    },
  };
  return self;
}
