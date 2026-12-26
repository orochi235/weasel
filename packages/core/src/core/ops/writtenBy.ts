import { getOwn } from '@weasel-js/registry';
import type { ResizeAnchor } from '@weasel-js/routing';
import { isNodeLocked, reachableIds, type GateSource } from '../scene/nodeGates';
import { quantizedShape } from '../scene/outputGrid';
import type { SceneMutators } from '../scene/sceneMutators';
import { legalSelection } from '../scene/sceneSelection';
import { slotIndex } from '../scene/treeOrder';
import { parentMisfit, relayerMisfit, relayeredSubtree } from '../scene/treeRules';
import { asNodeId, type Node, type NodeId, type Scene } from '../scene/types';
import type { ArrangeArgs } from './arrange';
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
 * batch, and the selection keeps what the scene's would. The answer is
 * quantized as the scene's quantize rule commits it. Locks are not applied:
 * a write to a locked node is answered as though it landed, so a caller can
 * see that the batch writes one.
 */
export function writtenBy(sc: Scene<unknown, string, unknown>, ops: readonly Op[]): Map<string, WrittenNode> | null {
  const copies: Op[] = [];
  for (const op of ops) {
    if (!op.name) {
      if (op.sessionOnly) continue;
      return null;
    }
    if (op.name === 'arrange' && !(op.args as ArrangeArgs | undefined)?.placed) return null;
    copies.push(op);
  }
  const recorder = createRecorder(sc);
  try {
    for (const op of copies) {
      const copy = sc.opRegistry.rebuild(op.name!, op.args);
      if (!copy) return null;
      copy.apply(recorder.adapter);
    }
  } catch {
    return null;
  }
  return recorder.written();
}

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
  for (const id of writes) {
    const node = getNode(id);
    if (!node) continue;
    const shape = isNodeLocked(gates, asNodeId(id)) ? node : quantizedShape(sc, node, anchors.get(id));
    after.set(id, { pose: shape.pose, data: shape.data, parent: node.parent, posed: posed.has(id) });
  }
  return after;
}

/** Every id removing `ids` takes, as the scene's removal does: their subtrees and the nodes of `all` depending on them. */
function removalClosureOf(
  ids: readonly string[],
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
  const removed = new Set(ids);
  for (const id of removed) {
    for (const child of getChildren(id)) removed.add(child);
    for (const dependent of dependents.get(id) ?? []) removed.add(dependent);
  }
  return [...removed];
}

function createRecorder(sc: Scene<unknown, string, unknown>) {
  const staged = new Map<string, RecordedNode | null>();
  const orders = new Map<string | null, string[]>();
  const writes = new Set<string>();
  const posed = new Set<string>();
  const anchors = new Map<string, ResizeAnchor>();
  const layerAt = new Map(sc.layers.map((layer, i) => [layer.id as string, i]));
  const getNode = (id: string): RecordedNode | undefined =>
    staged.has(id) ? staged.get(id) ?? undefined : sc.get(asNodeId(id));
  const getChildren = (parent: string | null): string[] =>
    (orders.get(parent) ?? (parent === null ? sc.roots : sc.childrenOf(asNodeId(parent)))).slice();
  const reads = { node: getNode, layerIndex: (layer: string) => layerAt.get(layer), children: getChildren };
  const gates = { layers: sc.layers, get: (id: NodeId) => getNode(id) };
  const parentOf = (id: string) => getNode(id)?.parent ?? null;
  const legal = (ids: readonly string[]) => [...legalSelection(ids, (kept) => reachableIds(gates, kept), parentOf)];
  let selection = legal(sc.getSelection());
  const narrow = () => { selection = legal(selection); };
  const requireNode = (id: string): RecordedNode => {
    const node = getNode(id);
    if (!node) throw new Error(`writtenBy: no node "${id}"`);
    return node;
  };
  const update = (id: string, fields: Partial<RecordedNode>) => {
    staged.set(id, { ...requireNode(id), ...fields });
  };
  const setPose = (id: string, pose: unknown, options?: { anchor?: ResizeAnchor }) => {
    update(id, { pose });
    writes.add(id);
    posed.add(id);
    if (options?.anchor === undefined) anchors.delete(id);
    else anchors.set(id, options.anchor);
  };
  const resolveLayout: SceneMutators<unknown, string, unknown>['resolveLayout'] =
    (key) => sc.registry.layout ? getOwn(sc.registry.layout, key) : undefined;
  const unlink = (id: string, parent: string | null) => {
    orders.set(parent, getChildren(parent).filter((child) => child !== id));
  };
  const getRemovalClosure = (ids: readonly string[]): string[] =>
    removalClosureOf(ids, new Set([...sc.nodes.keys(), ...staged.keys()]), getNode, getChildren);
  const adapter: SceneMutators<unknown, string, unknown> & {
    getSelection(): string[];
    setSelection(ids: string[]): void;
  } = {
    getNode,
    getParent: parentOf,
    getChildren,
    getRemovalClosure,
    getSelection: () => selection.slice(),
    resolveLayout,
    setPose,
    setLayoutPose: (id, pose) => setPose(id, pose),
    setData(id, data) {
      update(id, { data });
      writes.add(id);
    },
    setParent(id, parent) {
      const node = requireNode(id);
      const misfit = parentMisfit(reads, id, node.layer, parent);
      if (misfit) throw new Error(`writtenBy: cannot move "${id}" under "${parent}" (${misfit})`);
      unlink(id, node.parent);
      orders.set(parent, [...getChildren(parent), id]);
      update(id, { parent: parent === null ? null : asNodeId(parent) });
      narrow();
    },
    setChildOrder(parent, ids) {
      const held = getChildren(parent);
      const front = new Set(ids);
      if (front.size !== ids.length || ids.some((id) => !held.includes(id))) throw new Error('Invalid child order');
      orders.set(parent, [...ids, ...held.filter((id) => !front.has(id))]);
    },
    setLayer(id, layer) {
      const node = requireNode(id);
      const misfit = relayerMisfit(reads, id, layer);
      if (misfit) throw new Error(`writtenBy: cannot put "${id}" on layer "${layer}" (${misfit})`);
      // As the scene's: a node already on `layer` moves nothing, its subtree included.
      if (node.layer === layer) return;
      for (const sid of relayeredSubtree(reads, id)) update(sid, { layer });
      narrow();
    },
    setDependsOn: (id, dependsOn) => update(id, {
      dependsOn: typeof dependsOn === 'string' ? dependsOn : dependsOn?.map(asNodeId),
    }),
    setLayout(id, layout) {
      const resolved = typeof layout === 'string' ? resolveLayout(layout) : layout;
      if (resolved === undefined) throw new Error('Unknown layout');
      update(id, { layout: resolved ?? undefined });
    },
    setHidden: (id, hidden) => { update(id, { hidden }); narrow(); },
    setLocked: (id, locked) => { update(id, { locked }); narrow(); },
    setSelection: (ids) => { selection = legal(ids); },
    removeNode(id) {
      requireNode(id);
      for (const removed of getRemovalClosure([id])) {
        const node = getNode(removed);
        if (node) unlink(removed, node.parent);
        staged.set(removed, null);
        writes.delete(removed);
        posed.delete(removed);
      }
      narrow();
    },
    insertNode(node, index) {
      const parent = node.parent ?? null;
      if (getNode(node.id)) throw new Error('Cannot insert a duplicate node');
      if (parentMisfit(reads, node.id, node.layer, parent)) throw new Error(`writtenBy: cannot insert "${node.id}" under "${parent}"`);
      const order = getChildren(parent);
      order.splice(slotIndex(index ?? Infinity, order.length), 0, node.id);
      orders.set(parent, order);
      staged.set(node.id, { ...node, parent });
    },
  };
  const written = () => quantizedWrites(sc, { writes, posed, anchors }, getNode, gates);
  return { adapter, written };
}
