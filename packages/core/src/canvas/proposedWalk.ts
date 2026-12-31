/**
 * The nodes a scene's overrides propose (`PoseOverrides.proposed`), drawn by the walk that paints the scene: each in
 * its place among its siblings, under their clips and copies. A walk is handed them for one frame and keeps nothing.
 * They carry no `pickId`, so an id frame passes them by.
 */
import { proposedTree, type ProposedTree } from 'core/scene/proposedNodes';
import type { Node, Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { HierarchicalAdapter, SubtreeCullFor } from './buildSceneTree';
import { drawnScenePoseOf } from './drawnScenePose';
import { crossesPlanes, layerPlanes } from './reach/planeCrossings';

/** What a walk over a scene takes proposed nodes through. */
export interface ProposedWalk<TNode, TPose> {
  /** `adapter` with the proposed nodes in it, each at `toPose`'s answer or else its own pose. */
  over(adapter: HierarchicalAdapter<TNode, TPose>, toPose?: (node: TNode) => TPose): HierarchicalAdapter<TNode, TPose>;
  /** `prune`, which knows only the scene's nodes, keeping the proposed ones and every container they are in. */
  keeping(prune: SubtreeCullFor | undefined): SubtreeCullFor | undefined;
  /** A walk of the proposed nodes and the containers they are in alone. */
  readonly only: SubtreeCullFor;
  /** Whether a proposed node on `layer` is clipped or copied by a container on another parallax plane. */
  crossesPlanes(layer: string): boolean;
  /** Whether `id` is a proposed node the walk draws. */
  has(id: string): boolean;
}

/** What `scene` proposes now, for a walk over it; null with nothing proposed, which is nearly always. */
export function proposedWalkOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
): ProposedWalk<Node<TData, TLayer, TPose>, TPose> | null {
  const proposed = scene.overrides.proposed();
  const tree = proposed.length === 0 ? null : proposedTree(scene, proposed);
  return tree === null ? null : { ...walkOver(tree), crossesPlanes: (layer) => proposesCrossing(scene, tree, layer, toPose) };
}

function proposesCrossing<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, tree: ProposedTree<Node<TData, TLayer, TPose>>, layer: string,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
): boolean {
  const planes = layerPlanes(scene.layers);
  if (planes === null) return false;
  const lookup = (id: string) => tree.get(id) ?? scene.get(id as NodeId);
  const nodeAt = lookup as (id: string) => Node<unknown, string, unknown> | undefined;
  const drawn = drawnScenePoseOf(scene, toPose, lookup) as (node: Node<unknown, string, unknown>) => unknown;
  for (const node of tree.nodes()) {
    if (node.layer === layer && crossesPlanes(node as Node<unknown, string, unknown>, planes, nodeAt, drawn)) return true;
  }
  return false;
}

function walkOver<TNode extends { pose: TPose }, TPose>(tree: ProposedTree<TNode>): Omit<ProposedWalk<TNode, TPose>, 'crossesPlanes'> {
  return {
    over: (a, toPose) => ({
      getLayers: () => a.getLayers(),
      getNode: (id) => tree.get(id) ?? a.getNode(id),
      getChildren: (id) => tree.childrenOf(id),
      getPose: (id) => {
        const node = tree.get(id);
        return node === undefined ? a.getPose(id) : toPose ? toPose(node) : node.pose;
      },
      ...(a.composePose ? { composePose: a.composePose.bind(a) } : {}),
      ...(a.childFrame ? { childFrame: a.childFrame.bind(a) } : {}),
      ...(a.pickIdOf ? { pickIdOf: (id: string) => (tree.get(id) === undefined ? a.pickIdOf!(id) : undefined) } : {}),
      // The proposed nodes are this frame's: a container holding one answers no version.
      ...(a.childrenVersion ? { childrenVersion: (id: string) => (tree.holds(id) || tree.get(id) !== undefined ? undefined : a.childrenVersion!(id)) } : {}),
    }),
    only: () => (_parent, children) => children.filter((id) => tree.get(id) !== undefined || tree.holds(id)),
    has: (id) => tree.get(id) !== undefined,
    keeping: (prune) => prune && ((viewOf, painting) => {
      const keep = prune(viewOf, painting);
      return (parent, children) => {
        if (parent !== null && tree.get(parent) !== undefined) return children;
        if (!children.some((id) => tree.get(id) !== undefined || tree.holds(id))) return keep(parent, children);
        const kept = new Set(keep(parent, children.filter((id) => tree.get(id) === undefined)));
        return children.filter((id) => kept.has(id) || tree.get(id) !== undefined || tree.holds(id));
      };
    }),
  };
}

/** `source`'s `get`, answering a proposed node where the scene holds none, for a reader that walks up from one. */
export function withProposedLookup<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  source: { get(id: NodeId): Node<TData, TLayer, TPose> | undefined },
): { get(id: NodeId): Node<TData, TLayer, TPose> | undefined } {
  return {
    get: (id) => source.get(id)
      ?? (scene.overrides.proposed().find((p) => p.id === id) as Node<TData, TLayer, TPose> | undefined),
  };
}
