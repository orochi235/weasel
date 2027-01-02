import type { Op } from '@weasel-js/history';
import { createInsertOp } from './create';
import type { NodeFnKeys } from '../scene/nodeFields/nodeFnFields';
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
  /** The ids to remove, where they are not `node` alone: an insert's inverse names the nodes the insert added, which
   *  leave out `node` when it was there already. One no longer there is passed over. */
  roots?: readonly string[];
  /** Ids that removing `node` would take that the delete leaves untouched: an insert's inverse names the nodes that
   *  were there before the insert, such as a dependent that named the inserted node ahead of it. The delete throws,
   *  changing nothing, where one of them sits under a node that goes. */
  keep?: readonly string[];
  /** The ids removed by the last apply. An empty list records a no-op. */
  removed?: readonly string[];
  /** The removal is the inverse of an insertion. */
  undoInsert?: boolean;
  /** The registry keys of the captured nodes' functions, which JSON drops from the nodes themselves. Written by
   *  `apply`, where the adapter reads them. */
  fnKeys?: NodeFnKeys[];
}

/** Remove the live roots outside `keep` and capture the nodes undo needs to restore. */
export function createDeleteOp<TNode extends { id: string }>(args: DeleteArgs<TNode>): Op {
  const { label } = args;
  let node = args.node;
  let slot: SiblingSlot = args.slot ? serialSlot(args.slot) : slotFromIndex(args.index);
  const keep = new Set(args.keep);
  const roots = args.roots ?? [node.id];
  const argsForSerial: DeleteArgs<TNode> = { node, label, slot, cascaded: args.cascaded, ...(args.removed ? { removed: args.removed } : {}), ...(args.undoInsert ? { undoInsert: true } : {}), ...(args.roots ? { roots: args.roots } : {}), ...(args.keep ? { keep: args.keep } : {}), ...(args.fnKeys ? { fnKeys: args.fnKeys } : {}) };
  let captured: PlacedNode<TNode>[] = args.cascaded ?? [];
  const self: Op = {
    name: 'delete',
    args: argsForSerial,
    label,
    elideNoop: true,
    apply(adapter) {
      const a = adapter as DeleteAdapter<TNode>;
      const going = roots.filter((id) => !keep.has(id) && a.getNode(id) != null);
      if (going.length === 0) {
        captured = argsForSerial.cascaded = [];
        argsForSerial.removed = [];
        delete argsForSerial.fnKeys;
        return 'noop';
      }
      const snapshot = captureCascade(a, going, keep);
      const fnKeys = a.getFnKeys?.(snapshot.map((e) => e.node.id));
      // Undo puts back what was removed, not the copy the op was built from.
      const live = snapshot.find((e) => e.node.id === node.id)?.node;
      const parentId = treeParent(a, live ?? node);
      const observed = captureSlot(a, parentId, node.id);
      removeKeeping(a, going, keep, args.undoInsert);
      captured = argsForSerial.cascaded = snapshot.filter((entry) => a.getNode(entry.node.id) == null);
      argsForSerial.removed = captured.map((entry) => entry.node.id);
      if (fnKeys) {
        const removed = new Set(argsForSerial.removed);
        const removedKeys = fnKeys.filter((keys) => removed.has(keys.id));
        if (removedKeys.length > 0) argsForSerial.fnKeys = removedKeys;
        else delete argsForSerial.fnKeys;
      }
      if (live) node = argsForSerial.node = live;
      if (observed) {
        const capturedSlot: CapturedSiblingSlot =
          parentId === parentOf(node) ? observed : { ...observed, parentId };
        slot = argsForSerial.slot = capturedSlot;
      }
      if (captured.length === 0) return 'noop';
      return undefined;
    },
    invert() {
      if (argsForSerial.removed?.length === 0) return { label, apply: () => 'noop', invert: () => self };
      // `slot` places `node` where nothing was captured; every detach root
      // carries an anchor of its own in `captured`.
      return createInsertOp<TNode>({
        node, label, slot,
        ...(captured.length > 0 ? { cascaded: captured } : {}),
        ...(argsForSerial.fnKeys ? { fnKeys: argsForSerial.fnKeys } : {}),
      });
    },
  };
  return self;
}
