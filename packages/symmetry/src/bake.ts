import {
  UNION_OF_CHILDREN, heldInFrame, nodeAsShown, ownCopiesOf, statedFields, unionOfChildren, worldPoseOf, type Scene,
  type SceneNode,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { addInstance, copiedInstance, hasClip, originalInstance } from './bakeClips';
import { copyAll, keepShown, shownShift } from './bakeCopies';
import { isSymmetryGroup } from './group';
import { keepContentsPut } from './frames';

export { carryPose, type BoxPose, type CarriedPose } from './carry';

/** What {@link bakeSymmetry} did. */
export interface BakeResult {
  /** The plain group that replaced the symmetry group. */
  group: NodeId;
  /** Nodes whose copies could not be stored: unsupported poses, paint on another parallax plane,
   *  and paint under a clip on another plane. */
  skipped: NodeId[];
}

/**
 * Turn symmetry group `id` into a plain group holding its children and, for
 * every copy it drew, a real node: one undo step. A node nested inside that
 * draws copies, a symmetry group or any other, is baked first, so the copies
 * hold real nodes for its copies too. A copy keeps its leaf's data, and its pose is
 * carried through the copy's transform by {@link carryPose}; a leaf whose pose
 * is not a box, or whose layer is another parallax plane than the group's, is
 * reported in `skipped` and not copied. Returns `null` when `id` is not a
 * symmetry group, and throws, changing nothing, when it is locked or when a node
 * it holds would sit in a singular frame once the group is replaced, where no
 * stored pose keeps it where it drew. A locked node inside bakes like
 * any other, and its copies are locked. In a scene that composes frames, every
 * node stays where it drew. The group's `layout` is not carried to the plain
 * group: the copies arrive in it as new children, and a layout would arrange
 * originals and copies alike away from where they drew. A group that clips
 * (`clip` or `clipFromPose`) bakes each instance, the originals and every
 * copy, into a group of its own at the group's pose carried through the
 * copy, clipping as the group did, so each clips as it drew.
 */
export function bakeSymmetry(scene: Scene<unknown, string, unknown>, id: NodeId, label = 'Bake symmetry'): BakeResult | null {
  if (!isSymmetryGroup(scene, id)) return null;
  if (scene.isLocked(id)) throw new Error(`bakeSymmetry: "${id}", a group holding it, or its layer is locked`);
  // A lock inside the group guards its nodes from edits; baking moves and copies them whole, locks included.
  return scene.batch(label, () => scene.unlocked(() => bakeInBatch(scene, id)));
}

function bakeInBatch(scene: Scene<unknown, string, unknown>, id: NodeId): BakeResult {
  const skipped: NodeId[] = [];
  for (const child of [...scene.childrenOf(id)]) {
    for (const inner of [...descendantCopiers(scene, child)].reverse()) skipped.push(...bakeInBatch(scene, inner).skipped);
  }
  const group = scene.get(id)!;
  const shownAt = worldPoseOf(scene, id, 'shown');
  const copies = ownCopiesOf(nodeAsShown(scene.overrides, group), shownAt);
  const plain = replaceCopier(scene, group);
  const clipped = hasClip(group);
  const home = clipped ? addInstance(scene, plain, originalInstance(scene, group, shownAt, worldPoseOf(scene, id, 'document'))) : plain;
  const children = [...scene.childrenOf(id)];
  // The plain group derives its pose from its children, so it is no frame and scrolls nothing: a scrolled group's
  // children are stored where they showed.
  const held = heldInFrame(scene, id);
  const shownBefore = scene.scroll.get(id) === undefined ? null : held.map((c) => [c, worldPoseOf(scene, c, 'shown')] as const);
  const unplaced = keepContentsPut(scene, id, () => {
    for (const child of children) scene.move(child, home);
  });
  // A bake promises every node stays where it drew; the scene's batch reverts what it did so far.
  if (unplaced.length > 0) {
    throw new Error(`bakeSymmetry: "${unplaced[0]}" would sit in a singular frame under the plain group, where it cannot stay where it drew`);
  }
  const shift = shownShift(scene, held);
  if (shownBefore !== null) keepShown(scene, shownBefore, shift);
  for (const m of copies) {
    const at = clipped ? addInstance(scene, plain, copiedInstance(scene, group, shownAt, m, shift)) : plain;
    copyAll(scene, children, at, { m, shift, layer: group.layer, skipped });
  }
  retarget(scene, id, plain);
  scene.remove(id);
  return { group: plain, skipped: [...new Set(skipped)] };
}

function replaceCopier(scene: Scene<unknown, string, unknown>, node: SceneNode<unknown, string, unknown>): NodeId {
  const { id, layer, parent, pose } = node;
  const index = (parent === null ? scene.roots : scene.childrenOf(parent)).indexOf(id);
  const fields = withoutClip(statedFields(node));
  if (node.kind === 'mark') {
    return scene.add({
      kind: 'mark', layer, parent, index, pose, data: node.data, ...fields,
      ...(node.dependsOn !== undefined ? { dependsOn: node.dependsOn } : {}),
      ...(node.derivePose ? { derivePose: node.derivePose } : {}),
      ...(node.derivePath ? { derivePath: node.derivePath } : {}),
      ...(node.layout ? { layout: node.layout } : {}),
    });
  }
  return scene.add({
    kind: 'group', layer, parent, index, pose, ...fields,
    data: isSymmetryGroup(scene, id) ? withoutSymmetry(node.data) : node.data,
    dependsOn: 'children',
    derivePose: scene.registry.derivePose?.[UNION_OF_CHILDREN] ?? unionOfChildren,
  });
}

/** Point every node that derives from `from` at `to`, which stands in for it, so removing `from` takes none of them. */
function retarget(scene: Scene<unknown, string, unknown>, from: NodeId, to: NodeId): void {
  const dependents = [...scene.nodes.values()].filter((n) => Array.isArray(n.dependsOn) && n.dependsOn.includes(from));
  for (const n of dependents) scene.setDependsOn(n.id, (n.dependsOn as readonly NodeId[]).map((d) => (d === from ? to : d)));
}

function withoutClip<T extends { clip?: unknown }>(fields: T): Omit<T, 'clip'> {
  const { clip: _c, ...rest } = fields;
  return rest;
}

/** A symmetry group's data less its spec, which a plain group has no use for. */
function withoutSymmetry(data: unknown): Record<string, unknown> {
  const { symmetry: _s, ...rest } = (data ?? {}) as Record<string, unknown>;
  return rest;
}

/** Every node at or under `id` that draws copies, a symmetry group or any other: each is baked before the copies
 *  around it are made, so a copy holds real nodes composed through both, never a live copier that would repeat in
 *  directions the outer copy did not turn or mirror. */
function descendantCopiers(scene: Scene<unknown, string, unknown>, id: NodeId): NodeId[] {
  const out: NodeId[] = [];
  const walk = (n: NodeId): void => {
    const node = scene.get(n);
    if (node?.copiesFromPose) out.push(n);
    for (const c of scene.childrenOf(n)) walk(c);
  };
  walk(id);
  return out;
}
