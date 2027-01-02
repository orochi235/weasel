import type { InsertBatch } from './create';
/** The parts of the recorder `writtenBy` reads a batch through: the scene's tree with the batch's edits staged over it. */
import type { ResizeAnchor } from '@weasel-js/routing';
import { isNodeLocked, isPageStructure, type GateSource } from '../scene/nodeState/nodeGates';
import { quantizedWritableShape } from '../scene/poseWrites/outputGrid';
import { changesPose } from '../scene/poseWrites/poseRules';
import { sameValue } from '../scene/posing/sameValue';
import { stayingChildren } from '../scene/store/sceneMutators';
import { slotIndex } from '../scene/hierarchy/treeOrder';
import { parentMisfit, validatePlacement, type RuleReads } from '../scene/hierarchy/treeRules';
import { asNodeId, type Node, type NodeId, type Scene } from '../scene/types';
import { refusePageMembership } from '../scene/layers/pageMembership';
import type { stagedLayouts } from './stagedLayouts';
import type { WrittenNode } from './writtenBy';

type AnyScene = Scene<unknown, string, unknown>;

type StagedTree = ReturnType<typeof stagedTree>;

type StagedLayouts = ReturnType<typeof stagedLayouts>;

type RecordedNode = Node<unknown, string, unknown>;

/** What a batch's writes left each node, quantized as the scene's quantize rule commits an edit, locked nodes aside.
 *  Only the answer is: later ops in the batch read the raw writes. */
function quantizedWrites(
  sc: Scene<unknown, string, unknown>,
  { writes, posed, anchors }: { writes: ReadonlySet<string>; posed: ReadonlySet<string>; anchors: ReadonlyMap<string, ResizeAnchor> },
  getNode: (id: string) => RecordedNode | undefined,
  gates: GateSource,
): Map<string, WrittenNode> {
  const after = new Map<string, WrittenNode>();
  for (const id of new Set([...writes, ...posed])) {
    const node = getNode(id);
    if (!node) continue;
    const shape = writes.has(id) ? quantizedWritableShape(sc, node, isNodeLocked(gates, asNodeId(id)), anchors.get(id)) : node;
    after.set(id, { pose: shape.pose, data: shape.data, parent: node.parent, posed: posed.has(id) });
  }
  return after;
}

/** Every id removing `ids` takes, as the scene's removal does: their subtrees and the nodes of `all` depending on them,
 *  passing by those in `keep`. */
function removalClosureOf(
  ids: readonly string[],
  keep: readonly string[],
  all: Iterable<string>,
  getNode: (id: string) => RecordedNode | undefined,
  getChildren: (parent: string) => readonly string[],
): string[] {
  const dependents = new Map<string, string[]>();
  for (const id of all) {
    const sources = getNode(id)?.dependsOn;
    if (!sources || sources === 'children') continue;
    for (const source of sources) {
      const list = dependents.get(source) ?? [];
      list.push(id);
      dependents.set(source, list);
    }
  }
  const kept = new Set(keep);
  const removed = new Set(ids.filter((id) => !kept.has(id)));
  for (const id of removed) {
    for (const child of getChildren(id)) if (!kept.has(child)) removed.add(child);
    for (const dependent of dependents.get(id) ?? []) if (!kept.has(dependent)) removed.add(dependent);
  }
  return [...removed];
}

/** The scene's tree with a batch's edits staged over it. */
export function stagedTree(sc: AnyScene) {
  const staged = new Map<string, RecordedNode | null>();
  const orders = new Map<string | null, string[]>();
  const getNode = (id: string): RecordedNode | undefined => {
    const node = staged.has(id) ? staged.get(id) ?? undefined : sc.get(asNodeId(id));
    const order = orders.get(id);
    return node && order ? { ...node, children: order.map(asNodeId) } : node;
  };
  const getChildren = (parent: string | null): string[] =>
    (orders.get(parent) ?? (parent === null ? sc.roots : sc.childrenOf(asNodeId(parent)))).slice();
  const requireNode = (id: string): RecordedNode => {
    const node = getNode(id);
    if (!node) throw new Error(`writtenBy: no node "${id}"`);
    return node;
  };
  const update = (id: string, fields: Partial<RecordedNode>) => {
    staged.set(id, { ...requireNode(id), ...fields });
  };
  const unlink = (id: string, parent: string | null) => {
    orders.set(parent, getChildren(parent).filter((child) => child !== id));
  };
  const parentOf = (id: string) => getNode(id)?.parent ?? null;
  return { staged, orders, getNode, getChildren, requireNode, update, unlink, parentOf };
}

/** Whether an edit has met a lock, by the nodes and layers it says it touches. */
export function lockWatch(gates: GateSource & Pick<AnyScene, 'layers'>) {
  let met = false;
  const locked = (id: string): boolean => isNodeLocked(gates, asNodeId(id));
  return {
    locked,
    met: () => met,
    meet: () => { met = true; },
    guard: (id: string) => { met ||= locked(id); },
    guardLayer: (id: string) => { met ||= gates.layers.some((layer) => layer.id === id && layer.locked); },
  };
}

/** What a node holds as the batch leaves it: its pose, data, dependency list, and layout, and which nodes the batch wrote. */
export function stagedContent(
  sc: AnyScene,
  { getNode, requireNode, update }: StagedTree,
  layouts: StagedLayouts,
  gates: GateSource,
  guard: (id: string) => void,
) {
  const writes = new Set<string>();
  const posed = new Set<string>();
  const anchors = new Map<string, ResizeAnchor>();
  let restoringLayout = false;
  return {
    setPose(id: string, pose: unknown, options?: { anchor?: ResizeAnchor }): void {
      guard(id);
      const node = requireNode(id);
      posed.add(id);
      if (!changesPose(node, pose)) return;
      if (!restoringLayout) layouts.pose(node, pose);
      update(id, { pose });
      writes.add(id);
      if (options?.anchor === undefined) anchors.delete(id);
      else anchors.set(id, options.anchor);
    },
    setData(id: string, data: unknown): void {
      guard(id);
      if (sameValue(requireNode(id).data, data)) return;
      update(id, { data });
      writes.add(id);
    },
    setDependsOn(id: string, dependsOn: readonly string[] | 'children' | undefined): void {
      guard(id);
      requireNode(id);
      update(id, { dependsOn: typeof dependsOn === 'string' ? dependsOn : dependsOn?.map(asNodeId) });
    },
    setLayout(id: string, layout: RecordedNode['layout'] | null): void {
      const node = requireNode(id);
      if ((node.layout ?? null) === layout) return;
      if (!restoringLayout) layouts.change(node.id, true);
      update(id, { layout: layout ?? undefined });
    },
    withLayoutRestore(restore: () => void): void {
      const previous = restoringLayout;
      restoringLayout = true;
      try {
        restore();
      } finally {
        restoringLayout = previous;
      }
    },
    forget(id: string): void {
      writes.delete(id);
      posed.delete(id);
    },
    /** Write the poses the declared layouts settle to. False where a layout refuses the batch, or cannot be asked. */
    settle(): boolean {
      try {
        for (const { id, to } of layouts.settle()) {
          guard(id);
          if (!changesPose(requireNode(id), to)) continue;
          update(id, { pose: to });
          writes.add(id);
          posed.add(id);
          anchors.delete(id);
        }
        return true;
      } catch {
        return false;
      }
    },
    written: () => quantizedWrites(sc, { writes, posed, anchors }, getNode, gates),
  };
}

/** Where the batch puts nodes: under which parent, in what order, and whether they are there at all. */
export function stagedPlacing(
  sc: AnyScene,
  { staged, orders, getNode, getChildren, requireNode, update, unlink }: StagedTree,
  layouts: StagedLayouts,
  reads: RuleReads,
  { locked, meet, guard, guardLayer }: ReturnType<typeof lockWatch>,
) {
  const closureOf = (ids: readonly string[], keep: readonly string[] = []): string[] =>
    removalClosureOf(ids, keep, new Set([...sc.nodes.keys(), ...staged.keys()]), getNode, getChildren);
  const parentId = (parent: string | null): NodeId | null => (parent === null ? null : asNodeId(parent));
  const reorder = (parent: string | null, held: readonly string[], order: string[]): void => {
    if (sameValue(held, order)) return;
    layouts.change(parentId(parent));
    orders.set(parent, order);
  };
  const pageMembership = { get: getNode, keys: () => getChildren(null).map(asNodeId) };
  type Insertable = Omit<RecordedNode, 'id' | 'parent'> & { id: string; parent?: string | null };
  function insert(node: Insertable, index?: number, _fnKeys?: unknown, destination?: string | null, prechecked = false): void {
    const parent = destination === undefined ? (node.parent ?? null) : destination;
    if (getNode(node.id)) throw new Error('Cannot insert a duplicate node');
    if (!prechecked) {
      if (!isPageStructure(node)) guardLayer(node.layer);
      if (parent !== null) guard(parent);
    }
    if (validatePlacement(reads, node.id, { ...node, parent })) throw new Error(`writtenBy: cannot insert "${node.id}" under "${parent}"`);
    if (isPageStructure(node)) refusePageMembership('add', pageMembership, asNodeId(node.id), parentId(parent), node);
    layouts.move(asNodeId(node.id), null, parentId(parent));
    const order = getChildren(parent);
    order.splice(slotIndex(index ?? Infinity, order.length), 0, node.id);
    orders.set(parent, order);
    staged.set(node.id, { ...node, id: asNodeId(node.id), parent: parentId(parent) });
  }
  return {
    closureOf,
    setParent(id: string, parent: string | null): void {
      const node = requireNode(id);
      guard(id);
      if (parent !== null) guard(parent);
      if (node.parent !== parent && isPageStructure(node)) refusePageMembership('move', pageMembership, node.id, parentId(parent), node);
      const misfit = parentMisfit(reads, id, node.layer, parent);
      if (misfit) throw new Error(`writtenBy: cannot move "${id}" under "${parent}" (${misfit})`);
      if (parent === node.parent && getChildren(parent).at(-1) === id) return;
      layouts.move(node.id, node.parent, parentId(parent));
      unlink(id, node.parent);
      orders.set(parent, [...getChildren(parent), id]);
      update(id, { parent: parentId(parent) });
    },
    placeChild(id: string, index: number): void {
      const { parent } = requireNode(id);
      guard(id);
      const held = getChildren(parent);
      const order = held.filter((child) => child !== id);
      order.splice(slotIndex(index, order.length), 0, id);
      reorder(parent, held, order);
    },
    setChildOrder(parent: string | null, ids: readonly string[]): void {
      const held = getChildren(parent);
      const front = new Set(ids);
      if (front.size !== ids.length || ids.some((id) => !held.includes(id))) throw new Error('Invalid child order');
      const order = [...ids, ...held.filter((id) => !front.has(id))];
      if (stayingChildren(held, order, locked) === null) meet();
      reorder(parent, held, order);
    },
    insertNodes(...[entries, indexOf]: Parameters<InsertBatch<Insertable>>): void {
      for (const { node, parentId } of entries) {
        const parent = parentId === undefined ? node.parent : parentId;
        if (!isPageStructure(node)) guardLayer(node.layer);
        if (parent != null && getNode(parent)) guard(parent);
      }
      for (const entry of entries) insert(entry.node, indexOf(entry.node.id), undefined, entry.parentId, true);
    },
    insert,
    /** Remove `ids` and all they take along, and answer every id that went. */
    remove(ids: readonly string[], keep?: readonly string[], undoInsert?: boolean): readonly string[] {
      ids.forEach(requireNode);
      const closure = closureOf(ids, keep);
      const going = new Set(closure);
      if (closure.some((id) => getChildren(id).some((child) => !going.has(child)))) throw new Error('writtenBy: cannot remove a node and leave its child');
      if (!undoInsert) closure.forEach(guard);
      for (const removed of closure) {
        const node = getNode(removed);
        if (node?.parent && !going.has(node.parent)) layouts.move(node.id, node.parent, null);
      }
      for (const removed of closure) {
        const node = getNode(removed);
        if (node) unlink(removed, node.parent);
        staged.set(removed, null);
      }
      return closure;
    },
  };
}
