import { worldPoseLookup } from 'core/scene/posing/composePose';
import { poseDescriptorForNode, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { WorldPoint } from '@weasel-js/routing';
import { annotationLayerIds, type AnnotationFlag } from 'core/scene/layers/annotation';
import { DRAWS_SELF } from 'core/scene/nodeFields/drawnParts';
import { definesFrame } from 'core/scene/posing/effectivePose';
import { nodeGates, type GatedLayer, type GatedNode, type NodeGates } from 'core/scene/nodeState/nodeGates';
import { adapterDerivedPathOf } from '../nodeDraw/adapterDerivedPath';
import { withoutInheritedFrame } from '../nodeDraw/derivedPath';
import { pickTopmost, type PickCandidate, type PickSource } from '../picking/pickWalk';
import { scenePointQuery } from '../SceneCanvas/scenePointQuery';

/** Options for `createNestedHitTester`. */
export interface NestedHitOptions<TNode extends { id: string }, TPose> {
  /** Compose a child's local pose into world coords given its parent's world
   *  pose. Same shape as `composeRectPose` (the default expectation). */
  composePose: (parent: TPose, child: TPose) => TPose;
  /** How to read world poses. Default `AUTO_POSE_DESCRIPTOR`. */
  poseDescriptor?: PoseDescriptor<TPose>;
  /** Predicate for whether a node is a nesting parent body. The pick
   *  skips nodes for which this returns true so a click on a parent's
   *  painted body resolves to a child leaf, not the parent itself. Default:
   *  never. A node that consumes its children, such as a boolean group, is a
   *  leaf whatever this says, and is hit by its derived path. A node with
   *  `pickable: false` is skipped either way, and so is one the scene's gates
   *  put out of a pick: hidden, locked, page structure, or not drawn because an
   *  ancestor paints in its place. */
  isGroup?: (id: string, obj: TNode | undefined) => boolean;
}

/** Hit-test entry points for a nested scene: one that always picks the
 *  outermost ancestor, and one that steps deeper on alt-click. */
export interface NestedHitTester {
  /** Outermost-ancestor pick. Suitable as the chrome-level `pickEvery`: a
   *  casual click selects the whole top-level ancestor. Returns `null` on
   *  empty space. */
  pickOutermost: (world: WorldPoint) => string | null;
  /** Alt-aware selection-update pick. Without `alt`, returns the outermost
   *  ancestor (same as `pickOutermost`). With `alt`, returns one level
   *  deeper than the deepest currently-selected ancestor in the leaf's
   *  chain — repeated alt-clicks step ancestor → descendant → leaf. With
   *  `alt` and nothing in the chain selected, jumps straight to the leaf.
   *  Plug into `useSelectTool({ pickBest })`. */
  pickBest: (world: WorldPoint, alt: boolean, selection: readonly string[]) => string | null;
}

/** Build hit-testers that respect containers: a plain click selects the
 *  top-level ancestor, and alt-clicking descends one level at a time toward
 *  the leaf actually under the pointer. */
/** What `createNestedHitTester` reads its nodes through. */
export interface NestedHitAdapter<TNode extends { id: string }, TPose> {
  getNode: (id: string) => TNode | undefined;
  getNodes: () => readonly TNode[];
  getPose: (id: string) => TPose;
  /** The hierarchy: the gates and the ancestor chain both climb it, whatever a node's own `parent` field says. */
  getParent: (id: string) => string | null;
  /** The layers nodes sit on, including their visibility, locks, and annotation status. */
  getLayers?: () => readonly (GatedLayer & AnnotationFlag)[];
}

/** `node`'s flags, read as they stand, under the parent the adapter gives it. */
function gatedVia(node: Partial<GatedNode>, parent: string | null): GatedNode {
  return {
    get layer() { return node.layer as string; },
    parent,
    get hidden() { return node.hidden; },
    get locked() { return node.locked; },
    get consumesChildren() { return node.consumesChildren; },
    get page() { return node.page; },
    get pageRun() { return node.pageRun; },
  };
}

/** The adapter's hierarchy is authoritative even when its nodes carry a different parent. */
function ancestorIds(id: string, getParent: (id: string) => string | null): string[] {
  const ancestors: string[] = [];
  const seen = new Set([id]);
  for (let at = getParent(id); at !== null && !seen.has(at); at = getParent(at)) {
    ancestors.push(at);
    seen.add(at);
  }
  return ancestors;
}

function childrenByParent<TNode extends { id: string }>(
  nodes: readonly TNode[],
  getParent: (id: string) => string | null,
): Map<string | null, string[]> {
  const children = new Map<string | null, string[]>();
  for (const { id } of nodes) {
    const parent = getParent(id);
    const list = children.get(parent);
    if (list === undefined) children.set(parent, [id]);
    else list.push(id);
  }
  return children;
}

function nestedSource<TNode extends { id: string }, TPose>(
  adapter: NestedHitAdapter<TNode, TPose>,
  worldOf: (id: string) => TPose | null,
  isGroup: NonNullable<NestedHitOptions<TNode, TPose>['isGroup']>,
): { source: PickSource<TPose>; gates: NodeGates } {
  const layers = adapter.getLayers?.();
  const hidden = new Set(layers?.filter((layer) => layer.visible === false).map(({ id }) => id));
  const annotations = annotationLayerIds(layers);
  const layerIsPainted = (layer: string) => !hidden.has(layer) && !annotations.has(layer);
  const gated = new Map<string, GatedNode>();
  const gates = nodeGates({
    ...(layers === undefined ? {} : { layers }),
    get(id) {
      const found = gated.get(id);
      if (found !== undefined) return found;
      const node = adapter.getNode(id);
      if (node === undefined) return undefined;
      const wrapped = gatedVia(node as Partial<GatedNode>, adapter.getParent(id));
      gated.set(id, wrapped);
      return wrapped;
    },
  }, layerIsPainted);

  const nodes = adapter.getNodes();
  let children: Map<string | null, string[]> | undefined;
  const getPose = (id: string) => adapter.getPose(id);
  const pathOf = adapterDerivedPathOf({
    getNode: (id) => adapter.getNode(id),
    getPose,
    getWorldPose: (id) => worldOf(id) ?? getPose(id),
    getChildren: (id) => (children ??= childrenByParent(nodes, (child) => adapter.getParent(child))).get(id) ?? [],
  });
  // Keep the adapter's node identity so the painter cache can serve successive picks.
  const poses = new Map<string, TPose | null>();
  const poseAt = (id: string): TPose | null => {
    if (poses.has(id)) return poses.get(id)!;
    const pose = worldOf(id);
    poses.set(id, pose);
    return pose;
  };
  const source: PickSource<TPose> = {
    order: () => nodes as unknown as readonly PickCandidate<TPose>[],
    poseOf: (node) => poseAt(node.id)!,
    parentsOf: (node) => ancestorIds(node.id, (id) => adapter.getParent(id)).flatMap((id) => {
      const raw = adapter.getNode(id);
      return raw === undefined || poseAt(id) === null ? [] : [raw as unknown as PickCandidate<TPose>];
    }),
    isLocked: (node) => gates.locked(node.id),
    isHidden: (node) => gates.structure(node.id)
      || (node.consumesChildren !== true && isGroup(node.id, node as unknown as TNode))
      || (gates.parts(node.id) & DRAWS_SELF) === 0 || poseAt(node.id) === null,
    layerIsPainted,
    derivedPathOf: (node, pose) => {
      const path = pathOf(node.id);
      return path === null || pose === undefined ? path : withoutInheritedFrame(path, pose, getPose(node.id));
    },
  };
  return { source, gates };
}

/** Build hit-testers that step from the outermost eligible ancestor to the leaf under the pointer. */
export function createNestedHitTester<TNode extends { id: string }, TPose>(
  adapter: NestedHitAdapter<TNode, TPose>,
  opts: NestedHitOptions<TNode, TPose>,
): NestedHitTester {
  const descriptor = (opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<unknown>;
  const pointQuery = scenePointQuery<TPose>(descriptor, true, 0, (node) =>
    poseDescriptorForNode(descriptor, adapter.getNode(node.id)));
  const worldOf = worldPoseLookup({
    getParent: (id) => adapter.getParent(id),
    getPose: (id) => adapter.getPose(id),
    definesFrame: (id) => definesFrame((adapter.getNode(id) ?? {}) as Parameters<typeof definesFrame>[0]),
  }, opts.composePose);
  const isGroup = opts.isGroup ?? (() => false);
  const chainAt = ({ x, y }: WorldPoint): string[] => {
    const { source, gates } = nestedSource(adapter, worldOf, isGroup);
    const leaf = pickTopmost(source, pointQuery(x, y, { x: 1, y: 1 }));
    if (leaf === undefined) return [];
    const chain = ancestorIds(leaf, (id) => adapter.getParent(id)).reverse().filter((id) =>
      (adapter.getNode(id) as { pickable?: boolean } | undefined)?.pickable !== false
      && !gates.structure(id) && !gates.locked(id) && !gates.hidden(id)
      && (gates.parts(id) & DRAWS_SELF) !== 0);
    chain.push(leaf);
    return chain;
  };

  return {
    pickOutermost: (world) => chainAt(world)[0] ?? null,
    pickBest(world, alt, selection) {
      const chain = chainAt(world);
      if (!alt) return chain[0] ?? null;
      for (let i = chain.length - 1; i >= 0; i--) {
        if (selection.includes(chain[i]!)) return chain[Math.min(i + 1, chain.length - 1)]!;
      }
      return chain.at(-1) ?? null;
    },
  };
}
