import { worldPoseLookup } from 'core/scene/composePose';
import { poseDescriptorForNode, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { WorldPoint } from '@weasel-js/routing';
import { rectContainsPoint } from '@weasel-js/geom';
import { nodeGates, type GatedNode, type NodeGates } from './nodeGates';
import type { NodeId } from './types';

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
   *  never. A node with `pickable: false` is skipped either way, and so is one
   *  the scene's gates put out of a pick: hidden, locked, or page structure. */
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
export function createNestedHitTester<TNode extends { id: string }, TPose>(
  adapter: {
    getNode: (id: string) => TNode | undefined;
    getNodes: () => TNode[];
    getPose: (id: string) => TPose;
    getParent: (id: string) => string | null;
  },
  opts: NestedHitOptions<TNode, TPose>,
): NestedHitTester {
  const d = (opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<TPose>;
  const isGroup = opts.isGroup ?? (() => false);
  const worldOf = worldPoseLookup(adapter, opts.composePose);

  // The adapter's nodes carry the scene's flags when they are scene nodes; nodes without them pass every gate.
  const gatesNow = (): NodeGates => nodeGates({ get: (id: NodeId) => adapter.getNode(id) as GatedNode | undefined });

  /** `id` and its ancestors, outermost first, less page structure, which is never picked. */
  const ancestorChain = (id: string, gates: NodeGates): string[] => {
    const chain: string[] = [];
    const seen = new Set<string>();
    for (let cur: string | null = id; cur !== null && !seen.has(cur); cur = adapter.getParent(cur)) {
      seen.add(cur);
      if (!gates.structure(cur)) chain.push(cur);
    }
    return chain.reverse();
  };

  const hitLeaf = ({ x: wx, y: wy }: WorldPoint, gates: NodeGates): string | null => {
    const objs = adapter.getNodes();
    for (let i = objs.length - 1; i >= 0; i--) {
      const o = objs[i];
      if ((o as { pickable?: boolean }).pickable === false || isGroup(o.id, o)) continue;
      if (gates.hidden(o.id) || gates.locked(o.id) || gates.structure(o.id)) continue;
      const w = worldOf(o.id);
      if (!w) continue;
      const b = poseDescriptorForNode(d, o).getBounds(w);
      if (rectContainsPoint(b, wx, wy)) {
        return o.id;
      }
    }
    return null;
  };

  const pickOutermost = (world: WorldPoint): string | null => {
    const gates = gatesNow();
    const leaf = hitLeaf(world, gates);
    return leaf === null ? null : ancestorChain(leaf, gates)[0];
  };

  const pickBest = (world: WorldPoint, alt: boolean, selection: readonly string[]): string | null => {
    const gates = gatesNow();
    const leaf = hitLeaf(world, gates);
    if (leaf === null) return null;
    const chain = ancestorChain(leaf, gates);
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
