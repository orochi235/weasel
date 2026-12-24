import type { AnyNode } from 'core/scene/anyScene';
import type { NodeId } from 'core/scene/types';
import type { Op } from 'core/ops/types';
import { createInsertOp } from 'core/ops/create';
import { createSetLockedOp } from 'core/ops/nodeFlags';
import { copiedRoots, derivedSources } from '../selectionSubtree';
import type { AnyScene } from 'core/scene/anyScene';

/** What a copy is stored with. */
export interface CopyPlacement {
  readonly pose: unknown;
  /** The copy's `data`, where moving it moves geometry its data holds. Omitted, it is its source's. */
  readonly data?: unknown;
}

/** Where a copy of `node` is stored. `isRoot` is true for a selected
 *  node and false for one copied because an ancestor was. `source` is true for one copied, under its own parent,
 *  because a copy derives from it (`derivedSources`), and for what it holds. */
export type PlaceCopy = (id: NodeId, node: AnyNode, isRoot: boolean, source: boolean) => CopyPlacement;

function copySubtree(
  scene: AnyScene,
  id: NodeId,
  parent: NodeId | null,
  isRoot: boolean,
  place: PlaceCopy,
  label: string,
  ops: Op[],
  copyOf: Map<NodeId, NodeId>,
  relock: NodeId[],
  layers: { move: { from: string; to: string } | null; rank: ReadonlyMap<string, number>; floor?: string },
  source = false,
): NodeId | null {
  const node = scene.get(id);
  if (!node || copyOf.has(id)) return null;
  const newId = scene.mintId();
  copyOf.set(id, newId);
  const { move, rank, floor } = layers;
  const mapped = move !== null && node.layer === move.from ? move.to : node.layer;
  const layer = floor !== undefined && (rank.get(mapped) ?? -1) < (rank.get(floor) ?? -1) ? floor : mapped;
  const { pose, data = node.data } = place(id, node, isRoot, source);
  const copy = { ...node, id: newId, pose, data, parent, layer } as AnyNode;
  // Locked once its children are in: the scene refuses an add under a locked node.
  if (copy.locked === true) {
    delete (copy as { locked?: boolean }).locked;
    relock.push(newId);
  }
  ops.push(createInsertOp<AnyNode>({ node: copy, label }));
  for (const child of scene.childrenOf(id)) {
    copySubtree(scene, child, newId, false, place, label, ops, copyOf, relock, { ...layers, floor: layer }, source);
  }
  return newId;
}

/**
 * Insert ops copying each of `ids` with its whole subtree, so copying a group
 * produces a populated group. Ops are in pre-order: a parent is inserted
 * before its children. A copied root goes under `rootParent`, onto its layer with whatever of its
 * subtree shared the source's layer, or keeps its source's parent when that is undefined.
 * Every copied child is at or above its copied parent's layer.
 *
 * A copy whose pose derives from an id list brings copies of what it is drawn from (`derivedSources`), each under
 * its source's parent and left out of `copies`, so it lands where it is put. A copy that derives only its path
 * follows the copy of each node in its list that was copied, and the original of each that was not.
 */
export function copyOps(
  scene: AnyScene,
  ids: readonly string[],
  place: PlaceCopy,
  label: string,
  rootParent?: NodeId | null,
): { ops: Op[]; copies: NodeId[] } {
  const ops: Op[] = [];
  const copies: NodeId[] = [];
  const copyOf = new Map<NodeId, NodeId>();
  const relock: NodeId[] = [];
  const rank = new Map(scene.layers.map(({ id }, index) => [id, index]));
  for (const id of copiedRoots(scene, ids)) {
    const parent = rootParent !== undefined ? rootParent : scene.get(id)?.parent ?? null;
    const from = scene.get(id)?.layer;
    const to = rootParent === undefined || rootParent === null ? undefined : scene.get(rootParent)?.layer;
    const moveLayer = from !== undefined && to !== undefined && from !== to ? { from, to } : null;
    const newId = copySubtree(scene, id, parent, true, place, label, ops, copyOf, relock, { move: moveLayer, rank, floor: to });
    if (newId) copies.push(newId);
  }
  for (const id of copiedRoots(scene, derivedSources(scene, ids))) {
    const node = scene.get(id);
    if (node) copySubtree(scene, id, node.parent ?? null, false, place, label, ops, copyOf, relock, { move: null, rank }, true);
  }
  for (const op of ops) {
    const node = (op.args as { node: AnyNode }).node;
    const deps = node.dependsOn;
    if (!Array.isArray(deps) || !deps.some((dep) => copyOf.has(dep))) continue;
    (node as { dependsOn?: readonly NodeId[] }).dependsOn = deps.map((dep) => copyOf.get(dep) ?? dep);
  }
  for (const id of relock) ops.push(createSetLockedOp({ id, from: false, to: true, label }));
  return { ops, copies };
}
