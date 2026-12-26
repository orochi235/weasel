import type { Op } from './types';
import { createInsertOp } from './create';
import { captureSlot, parentOf, slotFromIndex, type CapturedSiblingSlot, type OrderedReader, type SiblingSlot } from './slot';

interface DeleteAdapter<TNode> extends OrderedReader {
  getParent?(id: string): string | null;
  removeNode(id: string): void;
  /** With `getChildren`, the subtree reads that snapshot the cascade before
   *  it runs. */
  getNode(id: string): TNode | undefined;
  /** Every id `removeNode` would take with this one. A store whose removal
   *  cascades past the subtree — the kit's scene takes a deleted node's
   *  dependents too — must answer here, or those nodes are absent from the
   *  snapshot and undo does not bring them back. */
  getRemovalClosure?(ids: readonly string[]): readonly string[];
}

/** A captured node plus its slot in its own parent's child list. */
export interface PlacedNode<TNode> {
  node: TNode;
  index: number;
  /** For a node whose parent stays, the next sibling that stays too, or `null` when none follows: the anchor its
   *  re-insert is placed by, as a `SiblingSlot`'s is. Absent for a node restored under a parent restored with it,
   *  whose ordinal is enough, and in entries saved before it was recorded. */
  before?: string | null;
  /** The parent `before` is among, where the node does not name it itself. */
  parentId?: string | null;
}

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
}

/** `id`'s ordinal among `parentId`'s children, or `-1` when it is not one. */
function indexIn(a: OrderedReader, parentId: string | null, id: string): number {
  return a.getChildren(parentId).indexOf(id);
}

function treeParent<TNode>(a: DeleteAdapter<TNode>, node: TNode & { id: string }): string | null {
  if (a.getParent) return a.getParent(node.id);
  const claimed = parentOf(node);
  if (claimed !== null) return claimed;
  const roots = a.getChildren(null);
  if (roots.includes(node.id)) return null;
  const pending = roots.slice();
  while (pending.length > 0) {
    const parent = pending.pop()!;
    const children = a.getChildren(parent);
    if (children.includes(node.id)) return parent;
    pending.push(...children);
  }
  return null;
}

/**
 * Snapshot everything removing `rootId` takes with it, `rootId` included.
 *
 * A cascade unlinks several disjoint subtrees, so the captured set is walked
 * as a forest: a node whose parent is not also going is a detach root, and
 * each one is emitted — ascending sibling index first, so every slot still
 * means what it meant — followed by its captured descendants preorder. The
 * closure's own order will not do: it can reach a dependent before the parent
 * it sits under, and re-inserting a child under a parent that is not back yet
 * puts it in the wrong place.
 */
function captureCascade<TNode extends { id: string }>(
  a: DeleteAdapter<TNode>,
  rootId: string,
): PlacedNode<TNode>[] {
  const closure = a.getRemovalClosure?.([rootId]);
  const taken = new Map<string, TNode>();
  if (closure) {
    for (const id of closure) {
      const node = a.getNode(id);
      if (node) taken.set(id, node);
    }
  } else {
    // No closure read: the cascade is the subtree, discovered here.
    const walk = (id: string): void => {
      const node = a.getNode(id);
      if (!node) return;
      taken.set(id, node);
      for (const kid of a.getChildren(id)) walk(kid);
    };
    walk(rootId);
  }

  // Parent edges come from the tree reads, which every adapter has; a node's
  // own `parent` field is not required of it.
  const takenKids = new Set<string>();
  for (const id of taken.keys()) for (const kid of a.getChildren(id)) if (taken.has(kid)) takenKids.add(kid);
  const detachRoots = [...taken.values()]
    .filter((n) => !takenKids.has(n.id))
    .map((n): PlacedNode<TNode> => {
      const parentId = treeParent(a, n);
      const siblings = a.getChildren(parentId);
      const index = siblings.indexOf(n.id);
      if (index < 0) return { node: n, index };
      // Anchored on a sibling that stays: one also going is not back yet when this entry is.
      const before = siblings.slice(index + 1).find((id) => !taken.has(id)) ?? null;
      return { node: n, index, before, ...(parentId === parentOf(n) ? {} : { parentId }) };
    })
    .sort((l, r) => l.index - r.index);

  const out: PlacedNode<TNode>[] = [];
  const emitSubtree = (entry: PlacedNode<TNode>): void => {
    out.push(entry);
    const kids = a.getChildren(entry.node.id);
    for (let i = 0; i < kids.length; i++) {
      const child = taken.get(kids[i]!);
      if (child) emitSubtree({ node: child, index: i });
    }
  };
  for (const entry of detachRoots) emitSubtree(entry);
  return out;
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
  let slot: SiblingSlot = args.slot ?? slotFromIndex(args.index);
  const argsForSerial: DeleteArgs<TNode> = { node, label, slot, cascaded: args.cascaded };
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
      captured = captureCascade(a, node.id);
      if (captured.some((e) => e.node.id === node.id)) answeredForCaptured(a);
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
      a.removeNode(node.id);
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
