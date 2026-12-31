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
  /** The registry keys of the captured nodes' functions, which JSON drops from the nodes themselves. Written by
   *  `apply`, where the adapter reads them. */
  fnKeys?: NodeFnKeys[];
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
 *  and undoes to nothing. With `roots`, it removes those instead of `node`. */
export function createDeleteOp<TNode extends { id: string }>(args: DeleteArgs<TNode>): Op {
  const { label } = args;
  let node = args.node;
  let slot: SiblingSlot = args.slot ? serialSlot(args.slot) : slotFromIndex(args.index);
  const keep = new Set(args.keep);
  const roots = args.roots ?? [node.id];
  const argsForSerial: DeleteArgs<TNode> = { node, label, slot, cascaded: args.cascaded, ...(args.roots ? { roots: args.roots } : {}), ...(args.keep ? { keep: args.keep } : {}), ...(args.fnKeys ? { fnKeys: args.fnKeys } : {}) };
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
      const going = answersForWhatItHolds(a) ? roots.filter((id) => a.getNode(id) != null) : roots;
      gone = going.length === 0;
      if (gone) return 'noop';
      captured = captureCascade(a, going, keep);
      if (captured.length > 0) answeredForCaptured(a);
      argsForSerial.cascaded = captured;
      const fnKeys = a.getFnKeys?.(captured.map((e) => e.node.id));
      if (fnKeys?.length) argsForSerial.fnKeys = fnKeys;
      else if (fnKeys) delete argsForSerial.fnKeys;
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
      removeKeeping(a, going, keep);
      return undefined;
    },
    invert() {
      if (gone) return { label, apply: () => 'noop', invert: () => self };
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
