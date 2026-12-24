import { worldPoseLookup } from 'core/scene/composePose';
import { poseDescriptorForNode, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { WorldPoint } from '@weasel-js/routing';
import { pathContainsPoint, rectContainsPoint, type Path } from '@weasel-js/geom';
import { resolveDerivedPath, type PathDerivingNode } from './derivedPath';
import { DRAWS_SELF } from './drawnParts';
import { createNodeMemoScope } from './nodeMemo';
import { nodeGates, type GatedLayer, type GatedNode, type GateSource, type NodeGates } from './nodeGates';
import type { DerivedDep, NodeId } from './types';

/** Options for `createNestedHitTester`. */
export interface NestedHitOptions<TNode extends { id: string }, TPose> {
  /** Compose a child's local pose into world coords given its parent's world
   *  pose. Same shape as `composeRectPose` (the default expectation). */
  composePose: (parent: TPose, child: TPose) => TPose;
  /** How to read world poses. Default `AUTO_POSE_DESCRIPTOR`. */
  poseDescriptor?: PoseDescriptor<TPose>;
  /** Predicate for "this object is a nesting parent body". The leaf scan
   *  skips objects for which this returns true so a click on a parent's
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
  getNodes: () => TNode[];
  getPose: (id: string) => TPose;
  /** The hierarchy: the gates and the ancestor chain both climb it, whatever a node's own `parent` field says. */
  getParent: (id: string) => string | null;
  /** The layers the nodes sit on, which hide and lock what is on them. Absent, no layer does either. */
  getLayers?: () => readonly GatedLayer[];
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

const derivesPath = (node: object): node is PathDerivingNode<unknown> =>
  (node as { derivePath?: unknown }).derivePath !== undefined && (node as { dependsOn?: unknown }).dependsOn !== undefined;

/** Build hit-testers that respect containers: a plain click selects the
 *  top-level ancestor, and alt-clicking descends one level at a time toward
 *  the leaf actually under the pointer. */
export function createNestedHitTester<TNode extends { id: string }, TPose>(
  adapter: NestedHitAdapter<TNode, TPose>,
  opts: NestedHitOptions<TNode, TPose>,
): NestedHitTester {
  const d = (opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<TPose>;
  const isGroup = opts.isGroup ?? (() => false);
  const worldOf = worldPoseLookup(adapter, opts.composePose);
  const memo = createNodeMemoScope();

  /** One read of the adapter, for one pick: its gates, and its nodes' derived paths in world coordinates. */
  const readNow = () => {
    const wrapped = new Map<string, GatedNode | undefined>();
    const source: GateSource = {
      ...(adapter.getLayers ? { layers: adapter.getLayers() } : {}),
      get(id) {
        if (wrapped.has(id)) return wrapped.get(id);
        const node = adapter.getNode(id) as Partial<GatedNode> | undefined;
        const out = node === undefined ? undefined : gatedVia(node, adapter.getParent(id));
        wrapped.set(id, out);
        return out;
      },
    };
    let children: Map<string | null, NodeId[]> | null = null;
    const childrenOf = (id: NodeId): readonly NodeId[] => {
      if (children === null) {
        children = new Map();
        for (const n of adapter.getNodes()) {
          const parent = adapter.getParent(n.id);
          const list = children.get(parent) ?? [];
          list.push(n.id as NodeId);
          children.set(parent, list);
        }
      }
      return children.get(id) ?? [];
    };
    const scope = {};
    const pathOf = (node: TNode): Path | null =>
      derivesPath(node) ? resolveDerivedPath(node as PathDerivingNode<TPose>, depOf, childrenOf, memo, scope) : null;
    const depOf = (id: NodeId): DerivedDep<TPose> | undefined => {
      const node = adapter.getNode(id);
      const pose = node === undefined ? null : worldOf(id);
      if (node === undefined || pose === null) return undefined;
      return {
        node: node as never,
        pose,
        get path() { return pathOf(node); },
        get children() { return childrenOf(id).map(depOf); },
      };
    };
    return { gates: nodeGates(source), pathOf };
  };
  type Read = ReturnType<typeof readNow>;

  /** Whether `id` may be the pick: not opted out with `pickable: false`, not page structure, and not locked. */
  const pickable = (id: string, gates: NodeGates): boolean =>
    (adapter.getNode(id) as { pickable?: boolean } | undefined)?.pickable !== false && !gates.structure(id) && !gates.locked(id);

  /** `id` and those of its ancestors that may be the pick, outermost first. */
  const ancestorChain = (id: string, gates: NodeGates): string[] => {
    const chain: string[] = [];
    const seen = new Set<string>();
    for (let cur: string | null = id; cur !== null && !seen.has(cur); cur = adapter.getParent(cur)) {
      seen.add(cur);
      if (pickable(cur, gates)) chain.push(cur);
    }
    return chain.reverse();
  };

  const hits = (o: TNode, wx: number, wy: number, read: Read): boolean => {
    if (derivesPath(o)) {
      const path = read.pathOf(o);
      return path !== null && pathContainsPoint(path, wx, wy);
    }
    const w = worldOf(o.id);
    return w !== null && rectContainsPoint(poseDescriptorForNode(d, o).getBounds(w), wx, wy);
  };

  const hitLeaf = ({ x: wx, y: wy }: WorldPoint, read: Read): string | null => {
    const { gates } = read;
    const objs = adapter.getNodes();
    for (let i = objs.length - 1; i >= 0; i--) {
      const o = objs[i];
      const consumes = (o as { consumesChildren?: boolean }).consumesChildren === true;
      if ((isGroup(o.id, o) && !consumes) || !pickable(o.id, gates) || (gates.parts(o.id) & DRAWS_SELF) === 0) continue;
      if (hits(o, wx, wy, read)) return o.id;
    }
    return null;
  };

  const pickOutermost = (world: WorldPoint): string | null => {
    const read = readNow();
    const leaf = hitLeaf(world, read);
    return leaf === null ? null : ancestorChain(leaf, read.gates)[0];
  };

  const pickBest = (world: WorldPoint, alt: boolean, selection: readonly string[]): string | null => {
    const read = readNow();
    const leaf = hitLeaf(world, read);
    if (leaf === null) return null;
    const chain = ancestorChain(leaf, read.gates);
    if (!alt) return chain[0];
    for (let i = chain.length - 1; i >= 0; i--) {
      if (selection.includes(chain[i])) {
        return chain[Math.min(i + 1, chain.length - 1)];
      }
    }
    return chain[chain.length - 1];
  };

  return { pickOutermost, pickBest };
}
