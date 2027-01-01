/** What a replay asks of the tree as it stands before running an op: whether its nodes and layers can go where it puts them,
 *  answered as why they cannot, or null. */
import type { DependentsIndex } from '../derived/dependents';
import type { RemoveSnapshot } from '../ops/kitOps';
import type { NodeLineage, Noted } from './nodeLineage';
import { hasChildren } from './treeShape';
import { parentMisfit } from './treeRules';
import type { LayerRecord, Node } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** Why an op does not fit the scene. `membership` marks one naming a node that is not there, or putting in one that is. */
export interface Misfit { readonly why: string; readonly membership?: true }

/** The parts of a scene's state the checks read. */
export interface TreeState<TData, TLayer extends string, TPose> {
  readonly nodes: ReadonlyMap<NodeId, Node<TData, TLayer, TPose>>;
  readonly layers: readonly LayerRecord<TLayer>[];
  readonly layerIndex: ReadonlyMap<TLayer, number>;
}

export type TreeChecks<TLayer extends string> = ReturnType<typeof createTreeChecks<unknown, TLayer, unknown>>;

export const unknownNode = (id: NodeId): Misfit => ({ why: `unknown node id "${id}"`, membership: true });
/** The node under `id` is not the one the op was recorded of. */
export const anotherNode = (id: NodeId): Misfit => ({ why: `another node holds the id "${id}"`, membership: true });

/** The layer under `id` is not the one the op was recorded of. */
export const anotherLayer = (id: string): Misfit => ({ why: `another layer holds the id "${id}"` });

export function createTreeChecks<TData, TLayer extends string, TPose>(
  { nodes, layers, layerIndex }: TreeState<TData, TLayer, TPose>,
  dependents: Pick<DependentsIndex, 'dependentsOf'>,
) {
  const heldNode = (id: NodeId): Misfit | null => (nodes.has(id) ? { why: `id collision on "${id}"`, membership: true } : null);
  const missingLayer = (layer: TLayer): Misfit | null => (layerIndex.has(layer) ? null : { why: `unknown layer "${layer}"` });
  const heldLayer = (layer: TLayer): Misfit | null => (layerIndex.has(layer) ? { why: `duplicate layer id "${layer}"` } : null);
  /** Only a user layer is renamed or taken away. */
  const notUserLayer = (layer: TLayer, verb: string): Misfit | null => {
    const at = layerIndex.get(layer);
    if (at === undefined) return missingLayer(layer);
    return layers[at]!.kind === 'user' ? null : { why: `cannot ${verb} system layer "${layer}"` };
  };
  /** Taking away a layer a node still sits on would leave the node on none. */
  const occupied = (layer: TLayer): Misfit | null => {
    for (const n of nodes.values()) if (n.layer === layer) return { why: `cannot remove layer "${layer}" while node "${n.id}" is on it` };
    return null;
  };
  const sunk = (id: NodeId, layer: TLayer): Misfit =>
    ({ why: `node "${id}" cannot be on layer "${layer}": a child may not render below its parent's layer` });
  /** A node on `layer` can sit under `parent` when the parent is there, is not `id` or below it, and paints no higher
   *  than `layer`. */
  const ruleReads = { node: (id: string) => nodes.get(id as NodeId), layerIndex: (layer: TLayer) => layerIndex.get(layer) };
  const misplaced = (id: NodeId, layer: TLayer, parent: NodeId | null): Misfit | null => {
    switch (parentMisfit(ruleReads, id, layer, parent)) {
      case null: return null;
      case 'missing': return unknownNode(parent!);
      case 'sinks': return sunk(id, layer);
      default: return { why: `cannot parent node "${id}" to itself or its own descendant` };
    }
  };
  /** Putting `id` on `layer` must leave no child of it on a lower one. */
  const sinksChild = (id: NodeId, layer: TLayer): Misfit | null => {
    const node = nodes.get(id);
    if (node === undefined || !hasChildren(node)) return null;
    const at = layerIndex.get(layer)!;
    for (const c of node.children) {
      const child = nodes.get(c)!;
      if ((layerIndex.get(child.layer) ?? -1) < at) return sunk(c, child.layer);
    }
    return null;
  };
  /** Removing `id` would leave a live node depending on it that `goes` does not cover pointing at none. */
  /** Taking away `id` must leave no live node but itself, and none `goes` passes, depending on it. */
  const strandsDependent = (id: NodeId, goes: (dependent: NodeId) => boolean): Misfit | null => {
    for (const d of dependents.dependentsOf(id)) {
      if (d !== id && nodes.has(d) && !goes(d)) return { why: `cannot remove node "${id}" while node "${d}" depends on it` };
    }
    return null;
  };
  /** Placing `layer` at `index` must keep every child on a layer no lower than its parent's. */
  const reorderSinks = (layer: TLayer, index: number): Misfit | null => {
    const order = [...layerIndex.keys()].sort((a, b) => layerIndex.get(a)! - layerIndex.get(b)!).filter((l) => l !== layer);
    order.splice(index, 0, layer);
    const place = new Map(order.map((l, i) => [l, i]));
    for (const n of nodes.values()) {
      const parent = n.parent === null ? undefined : nodes.get(n.parent);
      if (parent && place.get(n.layer)! < place.get(parent.layer)!) return sunk(n.id, n.layer);
    }
    return null;
  };
  /** Removing `id` would leave a child of it that is not in `within` under no parent. */
  const strandsChild = (id: NodeId, within?: ReadonlySet<NodeId>): Misfit | null => {
    const node = nodes.get(id);
    if (node === undefined || !hasChildren(node)) return null;
    const left = node.children.find((c) => within?.has(c) !== true);
    return left === undefined ? null : { why: `cannot remove node "${id}" and leave its child "${left}"` };
  };
  return {
    heldNode, missingLayer, heldLayer, notUserLayer, occupied, misplaced, sinksChild, strandsDependent, reorderSinks,
    strandsChild,
  };
}

/** The checks a `kit:remove` asks before each of its halves. */
export function createRemovalChecks<TData, TLayer extends string, TPose>(
  { nodes, layerIndex }: TreeState<TData, TLayer, TPose>,
  lineage: Pick<NodeLineage, 'differs'>,
  { heldNode, missingLayer, misplaced, strandsChild, strandsDependent }: TreeChecks<TLayer>,
) {
  /** Why undoing a removal could not put its nodes back: one is there, or its layer or the parent it goes under is not. */
  const cannotReturn = ({ nodes: gone, detached }: RemoveSnapshot<TData, TLayer, TPose>): Misfit | null => {
    for (const n of gone) {
      const unfit = heldNode(n.id) ?? missingLayer(n.layer);
      if (unfit) return unfit;
    }
    if (gone.length === 1) return misplaced(gone[0]!.id, gone[0]!.layer, detached[0]?.parent ?? null);
    const layerOf = new Map(gone.map((n) => [n.id, n.layer]));
    for (const d of detached) {
      const unfit = misplaced(d.id, layerOf.get(d.id)!, d.parent);
      if (unfit) return unfit;
    }
    // The restored subtree's own pairs: an untracked layer move can have put a child's layer under its parent's.
    for (const n of gone) {
      const parentLayer = n.parent === null ? undefined : layerOf.get(n.parent);
      if (parentLayer !== undefined && layerIndex.get(n.layer)! < layerIndex.get(parentLayer)!) {
        return { why: `node "${n.id}" cannot return to layer "${n.layer}": a child may not render below its parent's layer` };
      }
    }
    return null;
  };
  /** Why redoing a removal would take another node than it took, or leave one it did not stranded. */
  const cannotTake = (
    { nodes: gone, detached, dependedBy }: RemoveSnapshot<TData, TLayer, TPose>, noted: readonly Noted[] | undefined,
  ): Misfit | null => {
    const taken = gone.length === 1 ? null : new Set(gone.map((n) => n.id));
    const roots = taken && new Set(detached.map((d) => d.id));
    for (let i = 0; i < gone.length; i++) {
      const { id } = gone[i]!;
      const live = nodes.get(id);
      if (live === undefined) return unknownNode(id);
      if (lineage.differs(noted?.[i], live)) return anotherNode(id);
      const unfit = strandsChild(id, taken ?? undefined) ?? strandsDependent(id, (d) => taken?.has(d) === true || dependedBy?.includes(d) === true);
      if (unfit) return unfit;
      // Only the detached roots leave a parent's children; an inner node moved out would be left listed there.
      if (roots && !roots.has(id) && (live.parent === null || !taken!.has(live.parent))) {
        return { why: `cannot remove node "${id}" with a parent it has left` };
      }
    }
    return null;
  };
  return { cannotReturn, cannotTake };
}
