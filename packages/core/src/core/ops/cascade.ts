import { writeWithRollback } from './writeWithRollback';
/**
 * What removing nodes takes with them, captured so it can be put back: the
 * snapshot a delete's undo re-inserts, and the nodes a removal must leave
 * when it means to take only some of what the adapter cascades.
 */
import type { NodeFnKeys } from '../scene/nodeFields/nodeFnFields';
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
   *  snapshot and undo does not bring them back. With `keep`, the ids
   *  `removeNodes` would take given the same. */
  getRemovalClosure?(ids: readonly string[], keep?: readonly string[]): readonly string[];
  /** Remove `ids` and what they take as one edit, leaving each node of `keep` untouched. Without it, a removal that
   *  has to leave some takes them and puts them back, which makes them new nodes and meets their locks. */
  removeNodes?(ids: readonly string[], keep?: readonly string[], undoInsert?: boolean): void;
  /** Put back a node `removeNode` took, at sibling `index` when one is given. Needed only to put nodes back. */
  insertNode?(node: TNode, index?: number, fnKeys?: NodeFnKeys, parentId?: string | null): void;
  /** The registry keys of the functions `ids` carry, which `insertNode` resolves for a node read back from JSON. */
  getFnKeys?(ids: readonly string[]): NodeFnKeys[];
}

const NONE: ReadonlySet<string> = new Set();

/** A captured node plus its slot in its own parent's child list. */
export interface PlacedNode<TNode> {
  node: TNode;
  index: number;
  /** For a node whose parent stays, the next sibling that stays too, or `null` when none follows: the anchor its
   *  re-insert is placed by, as a `SiblingSlot`'s is. Absent for a node restored under a parent restored with it,
   *  whose ordinal is enough, and in entries saved before it was recorded. */
  before?: string | null;
  /** The immediate next sibling, including another captured entry, or null at the end. */
  next?: string | null;
  /** The parent as read from the tree. Older entries can use the node record. */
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

/** Every id removing `rootIds` takes, less `keep`: what the adapter's closure answers, else the subtrees. */
export function removalIds(
  a: Pick<CascadeAdapter<unknown>, 'getRemovalClosure' | 'getNode' | 'getChildren'>, rootIds: readonly string[], keep: ReadonlySet<string> = NONE,
): string[] {
  if (a.getRemovalClosure) {
    return keep.size === 0 ? [...a.getRemovalClosure(rootIds)] : a.getRemovalClosure(rootIds, [...keep]).filter((id) => !keep.has(id));
  }
  const out = new Set<string>();
  const walk = (id: string): void => {
    if (out.has(id) || keep.has(id) || !a.getNode(id)) return;
    out.add(id);
    for (const kid of a.getChildren(id)) walk(kid);
  };
  for (const id of rootIds) walk(id);
  return [...out];
}

/** `ids` less each one that removing an earlier one takes. */
export function outermostRemovals(a: CascadeAdapter<unknown>, ids: readonly string[], keep: ReadonlySet<string>): string[] {
  if (ids.length < 2) return [...ids];
  const taken = new Set<string>();
  return ids.filter((id) => {
    if (taken.has(id)) return false;
    for (const t of removalIds(a, [id], keep)) taken.add(t);
    return true;
  });
}

/**
 * Snapshot everything removing `rootIds` takes with them, `rootIds` included and `keep` left out.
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
  keep: ReadonlySet<string> = NONE,
): PlacedNode<TNode>[] {
  const taken = new Map<string, TNode>();
  for (const id of removalIds(a, rootIds, keep)) {
    const node = a.getNode(id);
    if (node) taken.set(id, node);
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
      return { node: n, index, parentId, ...(index < 0 ? {} : { next: siblings[index + 1] ?? null }) };
    })
    .sort((l, r) => l.index - r.index);

  const out: PlacedNode<TNode>[] = [];
  const emitSubtree = (entry: PlacedNode<TNode>): void => {
    out.push(entry);
    const kids = a.getChildren(entry.node.id);
    for (let i = 0; i < kids.length; i++) {
      const child = taken.get(kids[i]!);
      if (child) emitSubtree({ node: child, index: i, parentId: entry.node.id, next: kids[i + 1] ?? null });
    }
  };
  for (const entry of detachRoots) emitSubtree(entry);
  return out;
}


/** Where a captured entry goes back among its parent's current children. */
export function placeOf<TNode extends { id: string }>(
  a: Pick<CascadeAdapter<TNode>, 'getNode' | 'getChildren'>, entry: PlacedNode<TNode>, entries: ReadonlyMap<string, PlacedNode<TNode>>,
): number | undefined {
  if (entry.next === undefined && entry.before === undefined) return entry.index;
  const parentId = entry.parentId === undefined ? parentOf(entry.node) : entry.parentId;
  const siblings = a.getChildren(parentId);
  if (entry.next === undefined) return resolveSlot(siblings, { index: entry.index, before: entry.before });
  let next = entry.next;
  let index = entry.index;
  while (next !== null) {
    if (a.getNode(next) != null) {
      const at = siblings.indexOf(next);
      if (at >= 0) return at;
    }
    const successor = entries.get(next);
    if (!successor || !(successor.index > index)) return undefined;
    index = successor.index;
    next = successor.next ?? null;
  }
  return undefined;
}

/**
 * Remove `rootIds` and what they take, but for `keep`: a removal meant to take only some of what the adapter
 * cascades, such as the nodes an insert added but not a dependent already there. Throws before anything is written
 * where a kept node sits under one that goes, which would leave it nowhere.
 */
export function removeKeeping<TNode extends { id: string }>(
  a: CascadeAdapter<TNode>,
  rootIds: readonly string[],
  keep: ReadonlySet<string>,
  undoInsert = false,
): void {
  const roots = a.removeNodes ? outermostRemovals(a, rootIds, keep) : rootIds;
  if (keep.size > 0) {
    for (const id of removalIds(a, roots, keep)) {
      const child = a.getChildren(id).find((c) => keep.has(c));
      if (child !== undefined) throw new Error(`Cannot remove node "${id}" and leave its child "${child}"`);
    }
  }
  if (undoInsert && a.removeNodes) a.removeNodes(roots, [...keep], true);
  else if (keep.size === 0 && roots.length === 1) a.removeNode(roots[0]!);
  else if (a.removeNodes) a.removeNodes(roots, [...keep]);
  else removeAndPutBack(a, roots, keep);
}

/** Single-node writes must be reversible before the first removal. */
function removeAndPutBack<TNode extends { id: string }>(
  a: CascadeAdapter<TNode>, rootIds: readonly string[], keep: ReadonlySet<string>,
): void {
  const going = new Set(removalIds(a, rootIds, keep));
  const captured = captureCascade(a, rootIds);
  const capturedById = new Map(captured.map((entry) => [entry.node.id, entry]));
  const staying = captured.filter((entry) => !going.has(entry.node.id));
  if ((staying.length > 0 || rootIds.length > 1) && !a.insertNode) {
    throw new Error('Cannot restore nodes through an adapter without insertNode');
  }
  const keys = new Map(a.getFnKeys?.(captured.map((entry) => entry.node.id)).map((entry) => [entry.id, entry]));
  const restore = (entries: readonly PlacedNode<TNode>[]): void => {
    for (const entry of entries) {
      if (a.getNode(entry.node.id) != null) continue;
      a.insertNode!(entry.node, placeOf(a, entry, capturedById), keys.get(entry.node.id), entry.parentId);
    }
  };
  writeWithRollback((onRollback) => {
    if (a.insertNode) onRollback(() => restore(captured));
    for (const id of [...rootIds].reverse()) {
      if (a.getNode(id) != null) a.removeNode(id);
    }
    restore(staying);
  });
}
