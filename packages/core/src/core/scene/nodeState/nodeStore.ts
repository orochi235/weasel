/**
 * The scene's node store: the tree links, the reverse index of who derives
 * from whom, and the function fields a node carries beside its data.
 *
 * Everything here reads and writes `state.nodes` and `state.roots` directly;
 * none of it records. The kit ops call it from both of their directions.
 */
import { appendAll } from '@weasel-js/registry';
import { dwarn, type NodeId } from '@weasel-js/routing';
import { createDependentsIndex, type DependentsIndex } from '../derived/dependents';
import { shownCopyOf } from './nodeAsShown';
import { dropPoseKeyedMemoSlots, noteNodeFieldWrite } from './nodeMemo';
import { restoreFn, type FnBearingNode, type NodeFn, type NodeFnField, type RecordedFn } from '../nodeFields/nodeFnFields';
import { SceneMembershipError } from '../undo/staleReplay';
import { adoptChildList } from '../hierarchy/childList';
import { own } from '../store/owned';
import { slotIndex } from '../hierarchy/treeOrder';
import type { AddNodeSpec, Node } from '../types';
import type { MutableNode } from '../nodeTypes';

/** What the store keeps of a scene's state. */
export interface NodeStoreState<TData, TLayer extends string, TPose> {
  nodes: Map<NodeId, MutableNode<TData, TLayer, TPose>>;
  roots: NodeId[];
}

export function createNodeStore<TData, TLayer extends string, TPose>(
  state: NodeStoreState<TData, TLayer, TPose>,
  /** Called on every edit to the tree's links. */
  invalidateOrder: () => void,
  fnFields: readonly NodeFnField[],
) {
  const links = createTreeLinks(state, invalidateOrder, hasChildListReaders, childrenChanged);
  const derivations = createDerivationIndex(state, links);

  function hasChildListReaders(): boolean {
    return derivations.childDerived.size > 0 || !derivations.dependents.isEmpty();
  }

  function childrenChanged(parents: NodeId | Iterable<NodeId | null>): void {
    derivations.invalidateChildLists(parents);
  }

  return {
    ...derivations,
    ...links,
    ...createNodeFunctions<TData, TLayer, TPose>(fnFields),
  };
}

/** The tree's links: each node's parent, and each parent's ordered children. */
function createTreeLinks<TData, TLayer extends string, TPose>(
  state: NodeStoreState<TData, TLayer, TPose>,
  invalidateOrder: () => void,
  hasChildListReaders: () => boolean,
  childrenChanged: (parents: NodeId | Iterable<NodeId | null>) => void,
) {
  let changedParents: Set<NodeId> | undefined;

  function noteLinkChange(parent: NodeId | null): void {
    invalidateOrder();
    if (parent === null || !hasChildListReaders()) return;
    if (changedParents) changedParents.add(parent);
    else childrenChanged(parent);
  }

  function batchLinks<T>(edit: () => T): T {
    if (changedParents || !hasChildListReaders()) return edit();
    const parents = new Set<NodeId>();
    changedParents = parents;
    try {
      return edit();
    } finally {
      changedParents = undefined;
      if (parents.size > 0) childrenChanged(parents);
    }
  }

  function requireNode(id: NodeId): MutableNode<TData, TLayer, TPose> {
    const n = state.nodes.get(id);
    if (!n) throw new SceneMembershipError(`Scene: unknown node id "${id}"`);
    return n;
  }

  function siblingsOf(parent: NodeId | null): NodeId[] {
    if (parent === null) return state.roots;
    return adoptChildList(requireNode(parent));
  }

  function detach(id: NodeId): { parent: NodeId | null; index: number } {
    const node = requireNode(id);
    const sibs = siblingsOf(node.parent);
    const idx = sibs.indexOf(id);
    if (idx < 0) throw new Error(`Scene: node "${id}" not found in its parent's children`);
    sibs.splice(idx, 1);
    noteLinkChange(node.parent);
    return { parent: node.parent, index: idx };
  }

  function attach(id: NodeId, parent: NodeId | null, index: number): void {
    const sibs = siblingsOf(parent);
    sibs.splice(slotIndex(index, sibs.length), 0, id);
    const node = requireNode(id);
    node.parent = parent;
    noteLinkChange(parent);
  }

  function restoreChildLists(lists: ReadonlyMap<NodeId | null, readonly NodeId[]>): void {
    for (const [parent, before] of lists) {
      const siblings = siblingsOf(parent);
      siblings.length = 0;
      appendAll(siblings, before);
    }
    invalidateOrder();
    if (hasChildListReaders()) childrenChanged(lists.keys());
  }

  function descendants(id: NodeId, out: NodeId[]): void {
    const n = state.nodes.get(id);
    if (!n?.children) return;
    for (const c of n.children) {
      out.push(c);
      descendants(c, out);
    }
  }

  return { requireNode, siblingsOf, detach, attach, batchLinks, restoreChildLists, descendants };
}

/** Drop `node`'s pose-keyed derivations, and those on the copy a reader was handed of it as it shows. */
export function dropDerivedOf(node: object): void {
  dropPoseKeyedMemoSlots(node);
  const shown = shownCopyOf(node);
  if (shown !== undefined) dropPoseKeyedMemoSlots(shown);
}

/** One invalidation: every node whose memo it drops also invalidates the `'children'` containers holding it,
 *  each climbed once. */
function createDropWalk(
  nodes: ReadonlyMap<NodeId, { readonly parent: NodeId | null; readonly data: unknown }>,
  dependents: Pick<DependentsIndex, 'transitiveDependentsOf'>,
  childDerived: ReadonlySet<NodeId>,
) {
  let climbed: Set<NodeId> | null = null;
  const drop = (id: NodeId): void => {
    const node = nodes.get(id);
    if (node === undefined) return;
    dropDerivedOf(node);
    climb(node.parent);
  };
  const climb = (start: NodeId | null): void => {
    if (childDerived.size === 0) return;
    climbed ??= new Set();
    for (let cursor = start; cursor !== null && !climbed.has(cursor);) {
      climbed.add(cursor);
      const node = nodes.get(cursor);
      if (node === undefined) return;
      if (childDerived.has(cursor)) {
        dropDerivedOf(node);
        for (const dep of dependents.transitiveDependentsOf(cursor)) drop(dep);
      }
      cursor = node.parent;
    }
  };
  return { drop, climb };
}

const NONE_KEPT: ReadonlySet<NodeId> = new Set();

/** Who derives from whom: the reverse index of explicit `dependsOn` lists, the
 *  containers that hug their children, and the invalidation and removal walks
 *  over both. */
function createDerivationIndex<TData, TLayer extends string, TPose>(
  state: NodeStoreState<TData, TLayer, TPose>,
  { requireNode, descendants }: Pick<ReturnType<typeof createTreeLinks<TData, TLayer, TPose>>, 'requireNode' | 'descendants'>,
) {
  /** Maintained from `kit:add` / `kit:remove` — the only two places a node is
   *  created or destroyed, and unlike `add`/`remove` they replay on undo/redo.
   *  Only explicit `dependsOn` id lists are registered here; `'children'` is
   *  the ancestor walk in `invalidateDependents` instead. */
  const dependents = createDependentsIndex();

  /** Nodes carrying `dependsOn: 'children'`. Empty in every scene that has no
   *  container hugging its contents, which is what keeps the ancestor walk off
   *  the hot path. */
  const childDerived = new Set<NodeId>();

  /** Drop what derives from `id`, which every op that writes a field of the node calls.
   *
   *  Walks `id`'s whole subtree: under a composing pose strategy a container's
   *  move carries every descendant, and whatever derives from one. */
  function invalidateDependents(id: NodeId): void {
    if (childDerived.size === 0 && dependents.isEmpty()) return;
    const walk = dropWalk();
    walk.climb(state.nodes.get(id)?.parent ?? null);
    if (dependents.isEmpty()) return;
    const subtree: NodeId[] = [id];
    descendants(id, subtree);
    for (const src of subtree) for (const dep of dependents.transitiveDependentsOf(src)) walk.drop(dep);
  }

  /** Drop what derives from nodes that have just gone or come back, for a removal that left a dependent behind. */
  function invalidateDependentsOf(ids: Iterable<NodeId>): void {
    if (dependents.isEmpty()) return;
    const walk = dropWalk();
    for (const id of ids) for (const dep of dependents.transitiveDependentsOf(id)) walk.drop(dep);
  }

  /** The changed lists belong to the parents, even when those parents derive from something else. */
  function invalidateChildLists(parents: NodeId | Iterable<NodeId | null>): void {
    const walk = dropWalk();
    const invalidate = (parent: NodeId): void => {
      walk.drop(parent);
      for (const dep of dependents.transitiveDependentsOf(parent)) walk.drop(dep);
    };
    if (typeof parents === 'string') invalidate(parents);
    else for (const parent of parents) if (parent !== null) invalidate(parent);
  }

  const dropWalk = () => createDropWalk(state.nodes, dependents, childDerived);

  /** Track (or forget) a node whose `dependsOn` is `'children'`. Paired with
   *  `dependents.add` / `.remove` at every site a node is created or destroyed. */
  function trackChildDerived(id: NodeId, dependsOn: Node<TData, TLayer, TPose>['dependsOn']): void {
    if (dependsOn === 'children') childDerived.add(id);
    else childDerived.delete(id);
  }

  /** Point `id` at a different set of dependencies, keeping both indices and
   *  every memo that reads them in step. Shared by `kit:setDependsOn`'s two
   *  directions, which differ only in which value they install. */
  function retarget(id: NodeId, dependsOn: Node<TData, TLayer, TPose>['dependsOn']): void {
    const node = requireNode(id) as { dependsOn?: readonly NodeId[] | 'children' };
    if (dependsOn === undefined) delete node.dependsOn;
    else node.dependsOn = own(dependsOn);
    dependents.add(id, dependsOn === undefined || dependsOn === 'children' ? [] : dependsOn);
    trackChildDerived(id, dependsOn);
    fieldWritten(id);
  }

  /** Invalidate readers of a field written in place, including derivations of the node itself. */
  function fieldWritten(id: NodeId): void {
    const node = state.nodes.get(id);
    if (node !== undefined) {
      noteNodeFieldWrite(node);
      const shown = shownCopyOf(node);
      if (shown !== undefined) noteNodeFieldWrite(shown);
    }
    invalidateDependents(id);
  }

  /** Everything removing `rootIds` takes with it: each root's subtree, then
   *  every node deriving from any of those, then those nodes' subtrees in turn.
   *  A dependent is not a descendant, so the second pass is a separate
   *  reachability walk; `ids` grows as it runs, which is what carries the
   *  cascade transitively and upward through a dependent's own ancestors.
   *  The walk neither takes a node in `keep` nor passes through one.
   *
   *  Published as {@link Scene.removalClosure}, which is what the delete op and
   *  `buildDeleteOps` ask instead of rebuilding the walk from `dependsOn` and
   *  `children` — a third cascade relation is then added here alone. */
  function removalClosure(rootIds: readonly NodeId[], keep: ReadonlySet<NodeId> = NONE_KEPT): {
    ids: NodeId[];
    removing: Set<NodeId>;
  } {
    const ids: NodeId[] = [];
    const removing = new Set<NodeId>();
    function take(id: NodeId): void {
      if (removing.has(id) || keep.has(id)) return;
      removing.add(id);
      ids.push(id);
      for (const c of state.nodes.get(id)?.children ?? []) take(c);
    }
    for (const root of rootIds) take(root);
    for (let i = 0; i < ids.length; i++) {
      // The reverse index holds ids not yet in the scene; one of those takes nothing with it.
      if (!state.nodes.has(ids[i])) continue;
      for (const dep of dependents.dependentsOf(ids[i])) take(dep);
    }
    return { ids, removing };
  }

  return {
    dependents, childDerived, invalidateDependents, invalidateDependentsOf, fieldWritten, invalidateChildLists, trackChildDerived, retarget,
    removalClosure,
  };
}

/** The function fields a node carries beside its data, which no op payload can. */
function createNodeFunctions<TData, TLayer extends string, TPose>(
  fnFields: readonly NodeFnField[],
) {
  /** The functions a live `scene.add` attached, by the `kit:add` payload it
   *  recorded: redo replays that payload without the spec. Keyed on the
   *  payload rather than the node id because an id is reusable, and each
   *  add of it owns its own functions. */
  const addedFns = new WeakMap<object, Map<NodeFnField, NodeFn>>();

  /** Hold `spec`'s function fields against the `kit:add` payload that adds
   *  it, for that op to attach as it places the node, so nothing reads the
   *  node without them; redo replays the same payload. A function cannot travel
   *  through the serializable payload, and `dependsOn`, plain data, rides it. */
  function stageNodeFunctions(spec: AddNodeSpec<TData, TLayer, TPose>, payload: object): void {
    const attached = new Map<NodeFnField, NodeFn>();
    for (const field of fnFields) {
      const fn = (spec as unknown as Record<string, unknown>)[field.spec.field] as NodeFn | undefined;
      if (fn !== undefined) attached.set(field, fn);
    }
    if (attached.size > 0) addedFns.set(payload, attached);
  }

  /** The `kit:remove` payloads this session recorded, whose snapshot nodes still hold the live functions. One
   *  replayed from a persisted history holds none, and any object field it kept, such as a layout, lost its methods. */
  const liveRemoves = new WeakSet<object>();

  /** Re-attach those fields to a node restored from the `kit:remove` snapshot `payload`, from what it records of
   *  them. A field with no registry key keeps its function only when `payload` is live, and is dropped with a warning
   *  otherwise. */
  function restoreNodeFunctions(
    node: Node<TData, TLayer, TPose>,
    keys: Record<string, RecordedFn | undefined> | undefined,
    payload: object,
  ): void {
    const live = liveRemoves.has(payload);
    const target = node as unknown as FnBearingNode;
    for (const field of fnFields) {
      // A payload saved before a missing key was recorded shows one only by the object left in the field.
      const named = keys?.[field.spec.opKey];
      const recorded = named === undefined && target[field.spec.field] !== undefined ? null : named;
      if (recorded === undefined || (recorded === null && live)) continue;
      delete target[field.spec.field];
      restoreFn(field, target, recorded, 'kit:remove', dwarn);
    }
  }

  return { addedFns, stageNodeFunctions, restoreNodeFunctions, noteLiveRemove: (payload: object): void => { liveRemoves.add(payload); } };
}
