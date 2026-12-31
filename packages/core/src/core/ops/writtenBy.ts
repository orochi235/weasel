import { sameValue } from '../scene/sameValue';
import { changesPose } from '../scene/poseRules';
import { refuseNestedPageRun } from '../scene/uprightPages';
import { foundHiddenRetargeted } from '../scene/pathEffects/foundHidden';
import { getOwn } from '@weasel-js/registry';
import type { ResizeAnchor } from '@weasel-js/routing';
import { isNodeLocked, isPageStructure, reachableIds, type GateSource } from '../scene/nodeGates';
import { quantizedWritableShape } from '../scene/outputGrid';
import type { EditingSession } from '../scene/editingSession';
import { guardLifted } from '../scene/lockGuard';
import { stayingChildren, type SceneMutators } from '../scene/sceneMutators';
import { legalSelection } from '../scene/sceneSelection';
import { slotIndex } from '../scene/treeOrder';
import { parentMisfit, relayerMisfit, relayeredSubtree, validatePlacement } from '../scene/treeRules';
import { asNodeId, type Node, type NodeId, type Scene } from '../scene/types';
import type { ArrangeArgs } from './arrange';
import { stagedLayouts } from './stagedLayouts';
import type { Op } from './types';

/** A node's pose, data, and parent, as a batch of ops leaves them. `pose` is stored in `parent`'s frame. */
export interface WrittenNode {
  pose: unknown;
  data: unknown;
  parent: string | null;
  /** Whether the ops write its pose, even the one it has; false where they write only its data. */
  posed: boolean;
}

/**
 * The pose, data, and parent `ops` leave each node whose pose or data they write, by id, read by applying
 * them to a recorder rather than the scene; null when one cannot be read that
 * way. A node only re-parented, re-layered, inserted, or removed is not in it.
 * A registered op is read through a copy rebuilt from its args by the scene's
 * own `opRegistry`, since several record their undo on first apply and that
 * apply belongs to the real one. An op with no name cannot be copied, so the
 * answer is null when the batch holds one, unless it is `sessionOnly`, which
 * no other op's effect depends on and is left out.
 *
 * The recorder holds writes to the rules the scene does: a relayer takes the
 * subtree, a reparent or relayer the scene would refuse and a write naming a
 * node that is not there make the answer null, as the scene would refuse the
 * batch, and the selection keeps what the scene's would. The scene's declared
 * layouts settle over the staged tree once the last op is read, and each node
 * they move is in the answer; an arrival handler reads the live scene, so
 * where one is installed and would run the answer is null. The answer is
 * quantized as the scene's quantize rule commits it. Locks are not applied:
 * a write to a locked node is answered as though it landed, so a caller can
 * see that the batch writes one.
 */
export function writtenBy(sc: Scene<unknown, string, unknown>, ops: readonly Op[]): Map<string, WrittenNode> | null {
  return recordBatch(sc, ops)?.written() ?? null;
}

function recordBatch(sc: Scene<unknown, string, unknown>, ops: readonly Op[]): Recorder | null {
  const recorder = createRecorder(sc);
  for (const op of ops) {
    if (op.sessionOnly) continue;
    if (!recordedOn(recorder, sc, op)) return null;
  }
  return recorder.settle() ? recorder : null;
}

/** The document's node and child lookups after a batch, with its written poses and data quantized. */
export function stagedWrites(sc: Scene<unknown, string, unknown>, ops: readonly Op[]) {
  const recorder = recordBatch(sc, ops);
  if (!recorder) return null;
  const written = recorder.written();
  for (const [id, { pose, data }] of written) {
    const node = recorder.getNode(id)!;
    if (node.pose !== pose || node.data !== data) recorder.update(id, { pose, data });
  }
  return {
    written,
    source: {
      get: recorder.getNode,
      childrenOf: (id: NodeId) => (recorder.orders.get(id) as readonly NodeId[] | undefined) ?? sc.childrenOf(id),
      overrides: sc.overrides,
      scroll: sc.scroll,
      composition: sc.composition,
    },
  };
}

/**
 * Whether applying `ops` would run into a lock: the scene refuses to write, move, relayer, reorder, or remove a locked
 * node, or to put one in a locked container or on a locked layer. Each op is judged with the ones before it applied, so
 * a batch that unlocks a node may then write it. Ops are read as {@link writtenBy} reads them, up to the first that
 * cannot be, so true is always a refusal and a batch with an op of its own kind may still meet a lock. A session that
 * is read-only refuses every edit, and inside `scene.unlocked` no lock refuses one.
 */
export function writesLocked(sc: Scene<unknown, string, unknown>, ops: readonly Op[]): boolean {
  const edits = ops.filter((op) => !op.sessionOnly);
  // A host's partial scene has no locks to meet.
  if (edits.length === 0 || typeof sc.isLocked !== 'function') return false;
  if ((sc as Partial<Pick<EditingSession<unknown, string, unknown>, 'readOnly'>>).readOnly === true) return true;
  if (guardLifted(sc)) return false;
  const recorder = createRecorder(sc);
  for (const op of edits) {
    const read = recordedOn(recorder, sc, op);
    if (recorder.metLock()) return true;
    if (!read) return false;
  }
  recorder.settle();
  return recorder.metLock();
}

/** Apply a copy of `op` to `recorder`. False when it cannot be read that way, or the scene would refuse it. */
function recordedOn(recorder: Recorder, sc: Scene<unknown, string, unknown>, op: Op): boolean {
  if (!op.name || (op.name === 'arrange' && !(op.args as ArrangeArgs | undefined)?.placed)) return false;
  try {
    const copy = sc.opRegistry.rebuild(op.name, op.args);
    if (!copy) return false;
    copy.apply(recorder.adapter);
    return true;
  } catch {
    return false;
  }
}

type Recorder = ReturnType<typeof createRecorder>;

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
function stagedTree(sc: Scene<unknown, string, unknown>) {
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
function lockWatch(gates: GateSource & Pick<Scene<unknown, string, unknown>, 'layers'>) {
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

function createRecorder(sc: Scene<unknown, string, unknown>) {
  const { staged, orders, getNode, getChildren, requireNode, update, unlink, parentOf } = stagedTree(sc);
  const layouts = stagedLayouts(sc, getNode, getChildren);
  const writes = new Set<string>();
  const posed = new Set<string>();
  const anchors = new Map<string, ResizeAnchor>();
  const layerAt = new Map(sc.layers.map((layer, i) => [layer.id as string, i]));
  const reads = { node: getNode, layerIndex: (layer: string) => layerAt.get(layer), children: getChildren };
  const gates = { layers: sc.layers, get: (id: NodeId) => getNode(id) };
  const legal = (ids: readonly string[]) => [...legalSelection(ids, (kept) => reachableIds(gates, kept), parentOf)];
  let selection = legal(sc.getSelection());
  const narrow = () => { selection = legal(selection); };
  const { locked, met: metLock, meet: meetLock, guard, guardLayer } = lockWatch(gates);
  let restoringLayout = false;
  const setPose = (id: string, pose: unknown, options?: { anchor?: ResizeAnchor }) => {
    guard(id);
    const node = requireNode(id);
    posed.add(id);
    if (!changesPose(node, pose)) return;
    if (!restoringLayout) layouts.pose(node, pose);
    update(id, { pose });
    writes.add(id);
    if (options?.anchor === undefined) anchors.delete(id);
    else anchors.set(id, options.anchor);
  };
  const resolveLayout: SceneMutators<unknown, string, unknown>['resolveLayout'] =
    (key) => sc.registry.layout ? getOwn(sc.registry.layout, key) : undefined;
  const getRemovalClosure = (ids: readonly string[], keep: readonly string[] = []): string[] =>
    removalClosureOf(ids, keep, new Set([...sc.nodes.keys(), ...staged.keys()]), getNode, getChildren);
  const removeNodes = (ids: readonly string[], keep?: readonly string[]) => {
    ids.forEach(requireNode);
    const closure = getRemovalClosure(ids, keep);
    const going = new Set(closure);
    if (closure.some((id) => getChildren(id).some((child) => !going.has(child)))) throw new Error('writtenBy: cannot remove a node and leave its child');
    closure.forEach(guard);
    for (const removed of closure) {
      const node = getNode(removed);
      if (node?.parent && !going.has(node.parent)) layouts.move(node.id, node.parent, null);
    }
    for (const removed of closure) {
      const node = getNode(removed);
      if (node) unlink(removed, node.parent);
      staged.set(removed, null);
      writes.delete(removed);
      posed.delete(removed);
    }
    narrow();
  };
  const adapter: SceneMutators<unknown, string, unknown> & {
    getSelection(): string[];
    setSelection(ids: string[]): void;
  } = {
    getNode,
    getParent: parentOf,
    getChildren,
    getRemovalClosure,
    getFnKeys: () => [],
    getSelection: () => selection.slice(),
    resolveLayout,
    setPose,
    setLayoutPose: (id, pose) => setPose(id, pose),
    withLayoutRestore(restore) {
      const previous = restoringLayout;
      restoringLayout = true;
      try {
        restore();
      } finally {
        restoringLayout = previous;
      }
    },
    noteArranged: layouts.arranged,
    setData(id, data) {
      guard(id);
      if (sameValue(requireNode(id).data, data)) return;
      update(id, { data });
      writes.add(id);
    },
    setParent(id, parent) {
      const node = requireNode(id);
      guard(id);
      if (parent !== null) guard(parent);
      refuseNestedPageRun('move', id, parent, node.pageRun);
      const misfit = parentMisfit(reads, id, node.layer, parent);
      if (misfit) throw new Error(`writtenBy: cannot move "${id}" under "${parent}" (${misfit})`);
      if (parent === node.parent && getChildren(parent).at(-1) === id) return;
      layouts.move(node.id, node.parent, parent === null ? null : asNodeId(parent));
      unlink(id, node.parent);
      orders.set(parent, [...getChildren(parent), id]);
      update(id, { parent: parent === null ? null : asNodeId(parent) });
      narrow();
    },
    placeChild(id, index) {
      const { parent } = requireNode(id);
      guard(id);
      const held = getChildren(parent);
      const order = held.filter((child) => child !== id);
      order.splice(slotIndex(index, order.length), 0, id);
      if (sameValue(held, order)) return;
      layouts.change(parent);
      orders.set(parent, order);
    },
    setChildOrder(parent, ids) {
      const held = getChildren(parent);
      const front = new Set(ids);
      if (front.size !== ids.length || ids.some((id) => !held.includes(id))) throw new Error('Invalid child order');
      const order = [...ids, ...held.filter((id) => !front.has(id))];
      if (stayingChildren(held, order, locked) === null) meetLock();
      if (!sameValue(held, order)) layouts.change(parent === null ? null : asNodeId(parent));
      orders.set(parent, order);
    },
    setLayer(id, layer) {
      const node = requireNode(id);
      guard(id);
      const misfit = relayerMisfit(reads, id, layer);
      if (misfit) throw new Error(`writtenBy: cannot put "${id}" on layer "${layer}" (${misfit})`);
      // As the scene's: a node already on `layer` moves nothing, its subtree included.
      if (node.layer === layer) return;
      guardLayer(layer);
      const subtree = relayeredSubtree(reads, id);
      subtree.forEach(guard);
      for (const sid of subtree) update(sid, { layer });
      narrow();
    },
    setDependsOn(id, dependsOn) {
      guard(id);
      const node = requireNode(id);
      const to = typeof dependsOn === 'string' ? dependsOn : dependsOn?.map(asNodeId);
      const data = foundHiddenRetargeted(node.data, node.dependsOn, to);
      update(id, { dependsOn: to, ...(data === null ? {} : { data }) });
      if (data !== null) writes.add(id);
    },
    setLayout(id, layout) {
      guard(id);
      const resolved = typeof layout === 'string' ? resolveLayout(layout) : layout;
      if (resolved === undefined) throw new Error('Unknown layout');
      const node = requireNode(id);
      if ((node.layout ?? null) === resolved) return;
      if (!restoringLayout) layouts.change(node.id, true);
      update(id, { layout: resolved ?? undefined });
    },
    setHidden: (id, hidden) => { update(id, { hidden }); narrow(); },
    setLocked: (id, locked) => { update(id, { locked }); narrow(); },
    setSelection: (ids) => { selection = legal(ids); },
    removeNode: (id) => removeNodes([id]),
    removeNodes,
    insertNode(node, index) {
      const parent = node.parent ?? null;
      if (getNode(node.id)) throw new Error('Cannot insert a duplicate node');
      if (!isPageStructure(node)) guardLayer(node.layer);
      if (parent !== null) guard(parent);
      if (validatePlacement(reads, node.id, node)) throw new Error(`writtenBy: cannot insert "${node.id}" under "${parent}"`);
      layouts.move(asNodeId(node.id), null, parent === null ? null : asNodeId(parent));
      const order = getChildren(parent);
      order.splice(slotIndex(index ?? Infinity, order.length), 0, node.id);
      orders.set(parent, order);
      staged.set(node.id, { ...node, parent });
    },
  };
  const written = () => quantizedWrites(sc, { writes, posed, anchors }, getNode, gates);
  const settle = (): boolean => {
    try {
      for (const { id, to } of layouts.settle()) {
        guard(id);
        const node = requireNode(id);
        if (!changesPose(node, to)) continue;
        update(id, { pose: to });
        writes.add(id);
        posed.add(id);
        anchors.delete(id);
      }
      return true;
    } catch {
      return false;
    }
  };
  return { adapter, written, metLock, settle, getNode, update, orders };
}
