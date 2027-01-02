/**
 * What an in-flight gesture is proposing, resolved against the scene.
 *
 * An ongoing action names the ids it previews on its handle. A transform —
 * move, resize, rotate — publishes their poses to the scene's overrides, and
 * other actions answer `previewPose` on the handle. Resolving them means
 * knowing which ids are in flight, which of those are roots, whose preview
 * wins when two sources name the same id, and which are merely displaced
 * rather than dragged. None of that is about drawing, and a consumer with its
 * own renderer needs all of it.
 */

import type { GesturePreviewSource } from '../../../canvas/frame/gestureBounds';
import { previewDataAsShown } from '../../../canvas/previews/previewData';
import { nodeAsShown } from '../../../core/scene/nodeState/nodeAsShown';
import { previewedBy, previewLookupFor } from '../../../canvas/previews/previewLookup';
import type { ProposedNode } from '@weasel-js/routing';
import type { Node, NodeId, Scene } from '../../../core/scene/types';
import { asNodeId } from '../../../core/scene/types';
import { definesFrame, effectivePose } from '../../../core/scene/posing/effectivePose';
import { proposedTree, type ProposedTree } from '../../../core/scene/poseOverrides/proposedNodes';
import { composeWorldPose, composesFrames, type PoseAdapter } from '../../../core/scene/posing/composeFrame';
import { viewPoseAdapter } from '../../../core/scene/layout/scrollOffsets';
import { shownLocalPoseOf } from '../../../canvas/nodeDraw/derivedPath';

/** One node an in-flight gesture is previewing, as {@link resolvePreviews} returns it. */
export interface PreviewNode<TData, TLayer extends string, TPose> {
  id: NodeId;
  /** The node as committed, or as the gesture would add it. */
  node: Node<TData, TLayer, TPose>;
  /** Where the node draws, in world: the pose a source previews, else its
   *  effective pose — where the scene's overrides put it mid-transform —
   *  folded through every container's frame, previewed or not, and scrolled
   *  as the view scrolls it. */
  pose: TPose;
  localPose: TPose;
  dependencyChildren: readonly NodeId[];
  /** The interim data, or the committed one when only the pose is in flight. */
  data: TData;
  /**
   * The gesture is not carrying this one under the pointer — a layout sibling
   * reflowing into its destination slot. It reads better painted settled.
   */
  opaque: boolean;
  /** The scene does not hold this node: the gesture would add it. */
  added: boolean;
  /** Previewed descendants, and those a previewed frame carries, so a
   *  container's ghost brings its children. */
  children: PreviewNode<TData, TLayer, TPose>[];
}

/**
 * The previewing subtrees, as roots. A previewed node whose parent is also
 * previewing is a child of that parent's entry rather than a root of its own,
 * which is what lets a caller draw a container and its contents as one thing.
 * A previewed container whose pose is a frame brings every child it carries,
 * previewed or not. A source previews a pose in the frame the node is stored
 * in; each entry's pose is in world.
 *
 * A node a source would add (`previewAdds`) is an entry too, marked `added`:
 * under its parent's entry, in its place among the children, where the parent
 * is previewing, and otherwise a root, in its place among the roots previewed
 * from the same parent. An id with no node is skipped, and so is one a source
 * would delete (`previewRemoves`), with its subtree, a descendant another source
 * previews or adds included. A source's `previewPose` and `previewData` are
 * read only for the ids in its own `previewIds`.
 */
export function resolvePreviews<TData, TLayer extends string, TPose>(
  sources: Iterable<GesturePreviewSource>,
  scene: Scene<TData, TLayer, TPose>,
): PreviewNode<TData, TLayer, TPose>[] {
  return buildPreviews(sources, scene);
}

export function resolveShownPreviews<TData, TLayer extends string, TPose>(
  sources: Iterable<GesturePreviewSource>,
  scene: Scene<TData, TLayer, TPose>,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
): PreviewNode<TData, TLayer, TPose>[] {
  return buildPreviews(sources, scene, {
    data(source, id) {
      const value = source.previewData?.(id);
      return value === undefined ? undefined : previewDataAsShown(scene, source, asNodeId(id), value);
    },
    stored: (node) => nodeAsShown(scene.overrides, node).data,
  }, toPose);
}

function buildPreviews<TData, TLayer extends string, TPose>(
  sources: Iterable<GesturePreviewSource>,
  scene: Scene<TData, TLayer, TPose>,
  shownData?: {
    data(source: GesturePreviewSource, id: string): unknown;
    stored(node: Node<TData, TLayer, TPose>): TData;
  },
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
): PreviewNode<TData, TLayer, TPose>[] {
  const list = [...sources];
  // What a gesture's commit deletes it shows gone, however another previews it.
  const removedIds = new Set<string>();
  for (const source of list) for (const id of source.previewRemoves?.() ?? []) removedIds.add(id);
  const proposed: ProposedNode[] = [];
  for (const source of list) {
    const adds = source.previewAdds?.();
    if (adds) for (const add of adds) proposed.push(add);
  }
  const adds = proposedTree(scene, proposed);
  const nodeOf = (id: string): Node<TData, TLayer, TPose> | undefined => scene.get(asNodeId(id)) ?? adds?.get(id);
  // Removed with its container: an id is gone when it or anything above it, in the scene or proposed, is.
  const gone = new Map<string, boolean>();
  const removed = (id: string): boolean => {
    if (removedIds.size === 0) return false;
    const known = gone.get(id);
    if (known !== undefined) return known;
    gone.set(id, false); // a cycle among proposals reads as not removed, and proposedTree has already left it out
    const parent = nodeOf(id)?.parent;
    const answer = removedIds.has(id) || (parent != null && removed(parent));
    gone.set(id, answer);
    return answer;
  };
  const ids = new Set<string>();
  const owners = list.map((source) => [source, previewedBy(source)] as const);
  for (const [, previewing] of owners) {
    if (!previewing) continue;
    for (const id of previewing) if (!removed(id)) ids.add(id);
  }
  if (ids.size === 0 && adds === null) return [];
  const previewed = previewLookupFor(owners, shownData?.data);

  const opaque = new Set<string>();
  for (const source of list) {
    const settled = source.previewOpaqueIds?.();
    if (!settled) continue;
    for (const id of settled) opaque.add(id);
  }

  const composition = scene.composition;
  const framed = composesFrames(composition);
  const localPoseOf = toPose ? shownLocalPoseOf(scene, toPose) : undefined;
  const shown: PoseAdapter<TPose> = viewPoseAdapter(scene, {
    getPose: (id) => {
      const added = adds?.get(id);
      if (added) return toPose ? toPose(added) : added.pose;
      const node = nodeOf(id)!;
      const preview = previewed.pose(id) as TPose | null;
      if (preview != null) return toPose ? toPose({ ...nodeAsShown(scene.overrides, node), pose: preview }) : preview;
      return localPoseOf ? localPoseOf(node) : effectivePose(scene, node);
    },
    getParent: (id) => nodeOf(id)?.parent ?? null,
    definesFrame: (id) => {
      const node = nodeOf(id);
      return node === undefined || definesFrame(node);
    },
  } as PoseAdapter<TPose>, nodeOf);

  // `riding`: the frame `id` is stored in is drawn here, which an envelope's
  // children share with it.
  const build = (id: string, carriedOpaque = false, riding = false): PreviewNode<TData, TLayer, TPose> | null => {
    const node = nodeOf(id);
    if (!node || removed(id)) return null;
    const added = adds?.get(id) !== undefined;
    const data = added ? undefined : previewed.data(id) as TData | undefined;
    const isOpaque = carriedOpaque || opaque.has(id);
    const carries = framed && (definesFrame(node) || riding);

    const children: PreviewNode<TData, TLayer, TPose>[] = [];
    const childrenOf = (adds ? adds.childrenOf(id) : scene.childrenOf(asNodeId(id))) as readonly NodeId[];
    for (const childId of childrenOf) {
      if (!ids.has(childId) && !carries && adds?.get(childId) === undefined) continue;
      const child = build(childId, isOpaque && !ids.has(childId), carries);
      if (child) children.push(child);
    }

    return {
      id: asNodeId(id),
      node,
      pose: composeWorldPose(shown, id, composition.compose),
      localPose: shown.getPose(id),
      dependencyChildren: removedIds.size === 0 ? childrenOf : childrenOf.filter((child) => !removed(child)),
      data: data !== undefined ? data : shownData && !added ? shownData.stored(node) : node.data,
      opaque: isOpaque,
      added,
      children,
    };
  };

  const candidates: PreviewNode<TData, TLayer, TPose>[] = [];
  for (const id of ids) {
    const parent = scene.get(asNodeId(id))?.parent;
    if (parent != null && ids.has(parent)) continue;
    const root = build(id);
    if (root) candidates.push(root);
  }
  if (adds !== null) {
    for (const { id, parent } of adds.nodes()) {
      if (parent !== null && (ids.has(parent) || adds.get(parent) !== undefined)) continue;
      const root = build(id);
      if (root) candidates.push(root);
    }
  }
  // A frame carries its whole subtree, so it can reach a previewed node whose parent is not previewed.
  const nested = new Set<string>();
  for (const root of candidates) for (const child of root.children) for (const e of flattenPreviews([child])) nested.add(e.id);
  const roots = candidates.filter((root) => !nested.has(root.id));
  return adds === null ? roots : besideSiblings(roots, adds);
}

/** `roots` with each added one among the others from its parent, in the order the parent would hold them; the rest
 *  keep their order, and a run of siblings stands where its first stood. */
function besideSiblings<TData, TLayer extends string, TPose>(
  roots: PreviewNode<TData, TLayer, TPose>[],
  adds: ProposedTree<Node<TData, TLayer, TPose>>,
): PreviewNode<TData, TLayer, TPose>[] {
  const gaining = new Set(roots.filter((r) => r.added).map((r) => r.node.parent));
  if (gaining.size === 0) return roots;
  const out: PreviewNode<TData, TLayer, TPose>[] = [];
  const placed = new Set<NodeId | null>();
  const byId = new Map(roots.map((r) => [r.id as string, r]));
  for (const root of roots) {
    const parent = root.node.parent;
    if (!gaining.has(parent)) {
      out.push(root);
      continue;
    }
    if (placed.has(parent)) continue;
    placed.add(parent);
    for (const id of adds.childrenOf(parent)) {
      const sibling = byId.get(id);
      if (sibling) out.push(sibling);
    }
  }
  return out;
}

/** Every entry in the forest, parents before their children. */
export function flattenPreviews<TData, TLayer extends string, TPose>(
  roots: readonly PreviewNode<TData, TLayer, TPose>[],
): PreviewNode<TData, TLayer, TPose>[] {
  const out: PreviewNode<TData, TLayer, TPose>[] = [];
  const walk = (entry: PreviewNode<TData, TLayer, TPose>) => {
    out.push(entry);
    for (const child of entry.children) walk(child);
  };
  for (const root of roots) walk(root);
  return out;
}
