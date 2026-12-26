/**
 * What removing nodes takes with them, captured so it can be put back: the
 * snapshot a delete's undo re-inserts, and the nodes a removal must leave
 * when it means to take only some of what the adapter cascades.
 */
import { parentOf, resolveSlot, type OrderedReader } from './slot';

/** The reads and writes a cascade is captured, removed and put back through. */
export interface CascadeAdapter<TNode> extends OrderedReader {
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
  /** Put back a node `removeNode` took, at sibling `index` when one is given. Needed only to put nodes back. */
  insertNode?(node: TNode, index?: number): void;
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

/** The parent `node` sits under, read from the tree: `getParent` where the adapter has it, else the node's own
 *  `parent`, else a search of the tree from its roots. */
export function treeParent<TNode>(a: CascadeAdapter<TNode>, node: TNode & { id: string }): string | null {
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
 * Snapshot everything removing `rootIds` takes with them, `rootIds` included.
 *
 * A cascade unlinks several disjoint subtrees, so the captured set is walked
 * as a forest: a node whose parent is not also going is a detach root, and
 * each one is emitted — ascending sibling index first, so every slot still
 * means what it meant — followed by its captured descendants preorder. The
 * closure's own order will not do: it can reach a dependent before the parent
 * it sits under, and re-inserting a child under a parent that is not back yet
 * puts it in the wrong place.
 */
export function captureCascade<TNode extends { id: string }>(
  a: CascadeAdapter<TNode>,
  rootIds: readonly string[],
): PlacedNode<TNode>[] {
  const closure = a.getRemovalClosure?.(rootIds);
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
    for (const rootId of rootIds) walk(rootId);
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


/** Where a captured entry goes back among its parent's children: by its anchor where it has one, else its ordinal. */
export function placeOf<TNode extends { id: string }>(a: OrderedReader, entry: PlacedNode<TNode>): number | undefined {
  if (entry.before === undefined) return entry.index;
  const parentId = entry.parentId === undefined ? parentOf(entry.node) : entry.parentId;
  return resolveSlot(a.getChildren(parentId), { index: entry.index, before: entry.before });
}

/**
 * Remove `rootIds`, in reverse order, and put back what that took for which
 * `keeps` holds, at its slots: for a removal meant to take only some of what
 * the adapter cascades, such as the nodes an insert added but not a dependent
 * already there. Answers the whole capture, read before anything goes. A root
 * an earlier root's removal already took is not removed twice.
 */
export function removeKeeping<TNode extends { id: string }>(
  a: CascadeAdapter<TNode>,
  rootIds: readonly string[],
  keeps: (id: string) => boolean,
): PlacedNode<TNode>[] {
  const captured = captureCascade(a, rootIds);
  const seen = new Set(captured.map((e) => e.node.id));
  for (const id of [...rootIds].reverse()) {
    if (seen.has(id) && a.getNode(id) == null) continue;
    a.removeNode(id);
  }
  for (const entry of captured) {
    if (!keeps(entry.node.id) || a.getNode(entry.node.id)) continue;
    a.insertNode!(entry.node, placeOf(a, entry));
  }
  return captured;
}
