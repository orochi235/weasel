import type { LodOptions } from '../lod/lodWalk';
import { nodeShapesOf } from '../shapeTrait/nodeShapeRegistry';
/**
 * The nodes a scene's overrides propose (`PoseOverrides.proposed`), drawn by the walk that paints the scene: each in
 * its place among its siblings, under their clips and copies. A walk is handed them for one frame and keeps nothing.
 * They carry no `pickId`, so an id frame passes them by.
 */
import { createPart } from '@weasel-js/registry';
import { readingWith } from 'core/scene/sessions/editingSession';
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import { effectivePose } from 'core/scene/posing/effectivePose';
import { proposedTree, type ProposedTree } from 'core/scene/poseOverrides/proposedNodes';
import type { Node, NodeId, Scene } from 'core/scene/types';
import type { HierarchicalAdapter, SubtreeCullFor } from './buildSceneTree';
import { sceneDerivedPathOf, scenePaintPathOf, sceneShownToPose } from '../nodeDraw/derivedPath';
import { drawnScenePoseOf } from '../bounds/drawnScenePose';
import { crossesPlanes, layerPlanes, layerZooms } from '../reach/planeCrossings';

/** What a walk over a scene takes proposed nodes through. */
export interface ProposedWalk<TNode, TPose> {
  /** `adapter` with the proposed nodes at their effective local poses. */
  over(adapter: HierarchicalAdapter<TNode, TPose>): HierarchicalAdapter<TNode, TPose>;
  /** `prune`, which knows only the scene's nodes, keeping the proposed ones and every container they are in. */
  keeping(prune: SubtreeCullFor | undefined): SubtreeCullFor | undefined;
  /** A walk of the proposed nodes and the containers they are in alone. */
  readonly only: SubtreeCullFor;
  /** Whether a proposed node on `layer` is clipped or copied by a container on another parallax plane. */
  crossesPlanes(layer: string, lod?: LodOptions): boolean;
  /** Whether `id` is a proposed node the walk draws. */
  has(id: string): boolean;
}

/** The accepted preview tree and its reading share the lifetime of the current proposal. */
const previewIn = createPart((_scene: object) => ({
  version: -1,
  proposal: undefined as ReturnType<Scene<unknown, string, unknown>['overrides']['proposed']> | undefined,
  value: null as { tree: ProposedTree<unknown>; source: unknown } | null,
}));

function acceptedProposal<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>) {
  const proposal = scene.overrides.proposed();
  const held = previewIn(scene);
  if (proposal.length === 0) {
    held.proposal = undefined;
    held.value = null;
    return null;
  }
  const version = scene.getVersion();
  if (held.proposal !== proposal || held.version !== version) {
    const tree = proposedTree(scene, proposal);
    const source = tree === null ? null : readingWith(scene, scene.overrides);
    if (tree && source) {
      Object.defineProperties(source, {
        get: { value: (id: NodeId) => tree.get(id) ?? scene.get(id) },
        childrenOf: { value: (id: NodeId) => tree.get(id) ? tree.childrenOf(id) : scene.childrenOf(id) },
      });
    }
    held.version = version;
    held.proposal = proposal;
    held.value = tree && source ? { tree, source } : null;
  }
  return held.value as { tree: ProposedTree<Node<TData, TLayer, TPose>>; source: Scene<TData, TLayer, TPose> } | null;
}

/** The scene reading a proposed node derives against. Stored nodes still derive from the scene. */
export function sceneForProposal<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, node: Node<TData, TLayer, TPose>,
): Scene<TData, TLayer, TPose> {
  const preview = scene.overrides.proposed().length > 0 ? acceptedProposal(scene) : null;
  return preview?.tree.get(node.id) === undefined ? scene : preview.source;
}

/** What `scene` proposes now, for a walk over it; null with nothing proposed, which is nearly always. */
export function proposedWalkOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
): ProposedWalk<Node<TData, TLayer, TPose>, TPose> | null {
  const accepted = acceptedProposal(scene);
  if (accepted === null) return null;
  const { tree, source } = accepted;
  const local = toPose ? sceneShownToPose(source, toPose) : (node: Node<TData, TLayer, TPose>) => effectivePose(source, node);
  return { ...walkOver(tree, local), crossesPlanes: (layer, lod) => proposesCrossing(source, tree, layer, toPose, lod) };
}

function proposesCrossing<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, tree: ProposedTree<Node<TData, TLayer, TPose>>, layer: string,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose, lod?: LodOptions,
): boolean {
  const planes = layerPlanes(scene.layers);
  if (planes === null) return false;
  const lookup = (id: string) => tree.get(id) ?? scene.get(id as NodeId);
  const nodeAt = lookup as (id: string) => Node<unknown, string, unknown> | undefined;
  const drawn = drawnScenePoseOf(scene, toPose, lookup) as (node: Node<unknown, string, unknown>) => unknown;
  const shown = (node: Node<unknown, string, unknown>) => nodeAsShown(scene.overrides, node);
  const rungs = { zooms: layerZooms(scene.layers), shapes: nodeShapesOf(scene), lod };
  for (const node of tree.nodes()) {
    if (node.layer === layer && crossesPlanes(node as Node<unknown, string, unknown>, planes, nodeAt, drawn, shown, rungs)) return true;
  }
  return false;
}

function walkOver<TNode, TPose>(tree: ProposedTree<TNode>, local: (node: TNode) => TPose): Omit<ProposedWalk<TNode, TPose>, 'crossesPlanes'> {
  return {
    over: (a) => ({
      getLayers: () => a.getLayers(),
      getNode: (id) => tree.get(id) ?? a.getNode(id),
      getChildren: (id) => tree.childrenOf(id),
      getPose: (id) => {
        const node = tree.get(id);
        return node === undefined ? a.getPose(id) : local(node);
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
      ?? (scene.overrides.proposed().length > 0 ? acceptedProposal(scene)?.tree.get(id) : undefined),
  };
}

/** The derived paths used by both drawing and clipping, read in the tree that owns the node. */
export function previewPathsOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
) {
  const pathsIn = createPart((source: Scene<TData, TLayer, TPose>) => ({
    derived: sceneDerivedPathOf(source, toPose),
    paint: scenePaintPathOf(source, toPose),
  }));
  return {
    derived: (node: Node<TData, TLayer, TPose>, pose: TPose) => pathsIn(sceneForProposal(scene, node)).derived(node, pose),
    paint: (node: Node<TData, TLayer, TPose>, pose: TPose) => pathsIn(sceneForProposal(scene, node)).paint(node, pose),
  };
}
