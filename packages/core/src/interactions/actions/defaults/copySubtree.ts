import type { AnyNode } from 'core/scene/anyScene';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { createInsertOp } from 'core/ops/create';
import { createSetLockedOp } from 'core/ops/nodeFlags';
import { copiedRoots, subtreeIds } from '../targets/selectionSubtree';
import type { AnyScene } from 'core/scene/anyScene';
import type { ArrivingNode, CanDropIntoDep } from '../depTypes/layoutDeps';
import { arrivalRefusal } from '../targets/admitsChild';
import type { ContainerRefusal } from 'core/adapters/types';
import { worldEditToStorage, type Path } from '@weasel-js/geom';
import { foundHiddenNamed } from 'core/scene/pathEffects/derive';
import { effectivePose } from 'core/scene/posing/effectivePose';
import { isRectPose } from 'core/geometry/autoPoseDescriptor';
import { sceneDerivedPathOf } from 'canvas/nodeDraw/derivedPath';
import { scenePoseFrame } from '../transforms/poseFrame';

/** What a copy is stored with. */
export interface CopyPlacement {
  readonly pose: unknown;
  /** The copy's `data`, where moving it moves geometry its data holds. Omitted, it is its source's. */
  readonly data?: unknown;
}

/** Where a copy of `node` is stored. `isRoot` is true for a selected
 *  node and false for one copied because an ancestor was. A derived node whose sources are not all copied arrives
 *  as the plain node its copy will be (`standaloneCopyNode`), at the pose and with the path it shows. */
export type PlaceCopy = (id: NodeId, node: AnyNode, isRoot: boolean) => CopyPlacement;

/** `node` following nothing: without `derivePose`, `derivePath`, or a `dependsOn` beyond `kept`, the ids it still
 *  names for what it reads at render. What a copy given geometry of its own is stored as. */
export function withoutDerivation<T extends AnyNode>(node: T, kept: readonly string[] = []): T {
  const { derivePose: _pose, derivePath: _path, dependsOn: _deps, ...plain } = node;
  return (kept.length > 0 ? { ...plain, dependsOn: kept } : plain) as T;
}

/** `node` as a copy stores it when what it derives from is not all in `copied`: a plain node at the pose it shows,
 *  holding the path it shows as `data.path` where it derived its path, following nothing, and naming in `dependsOn`
 *  only what is copied with it. `node` itself when it derives nothing or everything it derives from is copied. */
export function standaloneCopyNode(scene: AnyScene, node: AnyNode, copied: ReadonlySet<string>): AnyNode {
  const deps = node.dependsOn;
  if ((node.derivePose === undefined && node.derivePath === undefined) || !Array.isArray(deps)) return node;
  if (deps.every((dep) => copied.has(dep))) return node;
  const out = { ...withoutDerivation(node, deps.filter((dep) => copied.has(dep))), pose: effectivePose(scene, node) } as AnyNode;
  return node.derivePath === undefined ? out : withShownPath(scene, node, out);
}

/** `plain` holding the path `node` derives and shows, stored as a path leaf stores one: in the box of a pose fit to
 *  it. `plain` as it is where `node` shows no path or has no box pose. */
function withShownPath(scene: AnyScene, node: AnyNode, plain: AnyNode): AnyNode {
  const path: Path | null = sceneDerivedPathOf(scene)(node);
  const frame = scenePoseFrame(scene);
  const world = frame.world(node.id);
  if (path === null || !isRectPose(world)) return plain;
  // The derived path is drawn where it is, whatever the node's own turn: it is stored under an unturned box.
  const stored = worldEditToStorage({ x: world.x, y: world.y, width: world.width, height: world.height }, path);
  const pose = frame.local(node.id, stored.pose);
  if (pose === null) return plain;
  const data = plain.data !== null && typeof plain.data === 'object' ? plain.data : {};
  return { ...plain, pose, data: { ...data, path: stored.path } } as AnyNode;
}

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
  copied: ReadonlySet<string>,
): NodeId | null {
  const stored = scene.get(id);
  if (!stored || copyOf.has(id)) return null;
  const node = standaloneCopyNode(scene, stored, copied);
  const newId = scene.mintId();
  copyOf.set(id, newId);
  const { move, rank, floor } = layers;
  const mapped = move !== null && node.layer === move.from ? move.to : node.layer;
  const layer = floor !== undefined && (rank.get(mapped) ?? -1) < (rank.get(floor) ?? -1) ? floor : mapped;
  const { pose, data = node.data } = place(id, node, isRoot);
  const copy = { ...node, id: newId, pose, data, parent, layer } as AnyNode;
  // Locked once its children are in: the scene refuses an add under a locked node.
  if (copy.locked === true) {
    delete (copy as { locked?: boolean }).locked;
    relock.push(newId);
  }
  ops.push(createInsertOp<AnyNode>({ node: copy, label }));
  for (const child of scene.childrenOf(id)) {
    copySubtree(scene, child, newId, false, place, label, ops, copyOf, relock, { ...layers, floor: layer }, copied);
  }
  return newId;
}

/**
 * The first container that refuses, with a reason, the copies `copyOps` would make of `ids`: each goes in its
 * source's parent, or in `rootParent` when given. Null when none does. Every path that commits `copyOps` asks this
 * first, and copies nothing on a refusal.
 */
export function copyRefusal(
  scene: AnyScene,
  ids: readonly string[],
  canDropInto: CanDropIntoDep | undefined,
  rootParent?: NodeId | null,
): ContainerRefusal | null {
  if (canDropInto === undefined) return null;
  const arriving = new Map<NodeId, ArrivingNode[]>();
  for (const id of copiedRoots(scene, ids)) {
    const node = scene.get(id);
    const parent = rootParent === undefined ? node?.parent ?? null : rootParent;
    if (node === undefined || parent === null) continue;
    const held = arriving.get(parent);
    if (held) held.push(node);
    else arriving.set(parent, [node]);
  }
  for (const [parent, nodes] of arriving) {
    const refusal = arrivalRefusal(scene, parent, nodes, canDropInto);
    if (refusal) return refusal;
  }
  return null;
}

/**
 * Insert ops copying each of `ids` with its whole subtree, so copying a group
 * produces a populated group. Ops are in pre-order: a parent is inserted
 * before its children. A copied root goes under `rootParent`, onto its layer with whatever of its
 * subtree shared the source's layer, or keeps its source's parent when that is undefined.
 * Every copied child is at or above its copied parent's layer.
 *
 * A copy of a node deriving its pose or path from an id list follows the copies when everything in the list is
 * copied with it. When not, it is stored plain, at the pose and with the path it shows (`standaloneCopyNode`), and follows
 * nothing: what `place` makes of that pose, an offset say, is where it lands.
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
  const roots = copiedRoots(scene, ids);
  const copied = new Set<string>(roots.flatMap((root) => subtreeIds(scene, root)));
  for (const id of roots) {
    const parent = rootParent !== undefined ? rootParent : scene.get(id)?.parent ?? null;
    const from = scene.get(id)?.layer;
    const to = rootParent === undefined || rootParent === null ? undefined : scene.get(rootParent)?.layer;
    const moveLayer = from !== undefined && to !== undefined && from !== to ? { from, to } : null;
    const newId = copySubtree(scene, id, parent, true, place, label, ops, copyOf, relock, { move: moveLayer, rank, floor: to }, copied);
    if (newId) copies.push(newId);
  }
  for (const op of ops) {
    const node = (op.args as { node: AnyNode }).node;
    const deps = node.dependsOn;
    if (!Array.isArray(deps) || !deps.some((dep) => copyOf.has(dep))) continue;
    const named = (dep: NodeId): NodeId => copyOf.get(dep) ?? dep;
    const copy = node as { dependsOn?: readonly NodeId[]; data: unknown };
    copy.data = foundHiddenNamed(copy.data, deps, named);
    copy.dependsOn = deps.map(named);
  }
  for (const id of relock) ops.push(createSetLockedOp({ id, from: false, to: true, label }));
  return { ops, copies };
}
