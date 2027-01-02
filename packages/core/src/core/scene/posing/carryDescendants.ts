/**
 * Bringing a node's descendants along when something writes the node's pose
 * and nothing writes theirs: a layout restacking a container, a drop landing
 * one, a page move. A descendant stored in a frame that moves rides it; one
 * stored above it, under an envelope, stays behind unless it is written too.
 */
import { appendAll } from '@weasel-js/registry';
import { composesFrames, composeWorldPose, frameAtOrAbove, rebaseLocalPose, type PoseAdapter, type PoseComposition } from './composeFrame';
import { scenePoseAdapter } from '../store/scenePoseAdapter';
import { definesFrame, documentPose, type PoseSource } from './effectivePose';
import { authoredPoseForWorld, authoredWorldPose } from './authoredWorldPose';
import { dependencyIdsOf } from '../derived/dependents';
import type { NodeId, Scene } from '../types';

/** What carrying reads: the tree, every stored pose, and how poses compose. */
export interface CarrySource<TPose> {
  childrenOf(id: NodeId): readonly NodeId[];
  poses: PoseAdapter<TPose>;
  composition: PoseComposition<TPose>;
  /** Authored and derived poses when the source can distinguish them. */
  source?: PoseSource<TPose>;
  /** Poses already scheduled by the caller, read when testing a derived fallback. */
  staged?: ReadonlyMap<string, TPose>;
}

/** A {@link CarrySource} over a scene's document poses. */
export function sceneCarrySource(
  scene: Scene<unknown, string, unknown>, staged?: ReadonlyMap<string, unknown>,
): CarrySource<unknown> {
  return {
    childrenOf: (id) => scene.childrenOf(id),
    poses: scenePoseAdapter(scene),
    composition: scene.composition,
    source: scene,
    ...(staged === undefined ? {} : { staged }),
  };
}

/**
 * The stored poses that bring `root`'s descendants along with it: each one's
 * world pose put through `translate`, rebased into the frame it is stored in.
 * A descendant stored in the frame of `root` or of a node under it is left
 * out, since that frame carries it (where the composition composes frames),
 * and so is one `translate` answers null for and one stored in a singular
 * frame, where no stored pose follows it, as a translate leaves one
 * (`localDelta`). A descendant `moving` names is moving on its own: it and everything
 * under it are left to whoever moves it.
 */
export function carriedDescendants<TPose>(
  source: CarrySource<TPose>,
  root: NodeId,
  translate: (world: TPose, id: NodeId) => TPose | null,
  moving: (id: NodeId) => boolean = () => false,
  nextRootPose?: TPose,
): Map<NodeId, TPose> {
  const { poses, composition } = source;
  // Where poses are stored as world, no frame carries anything.
  const carries = composesFrames(composition);
  const under = new Set<NodeId>([root]);
  const out = new Map<NodeId, TPose>();
  let derived: Map<NodeId, { authored: TPose; shown: TPose }> | undefined;
  const walk = (at: NodeId): void => {
    for (const id of source.childrenOf(at)) {
      if (moving(id)) continue;
      under.add(id);
      const parent = poses.getParent(id);
      const frame = frameAtOrAbove(poses, parent);
      if (!carries || frame === null || !under.has(frame as NodeId)) {
        const world = translate(composeWorldPose(poses, id, composition.compose), id);
        if (world !== null) {
          const node = source.source?.get(id);
          if (node?.derivePose !== undefined) {
            const authored = translate(authoredWorldPose(poses, composition, id, node.pose), id);
            if (authored !== null) (derived ??= new Map()).set(id, { authored, shown: world });
          } else {
            const stored = rebaseLocalPose(poses, world, parent, composition.compose, composition.decompose);
            if (stored !== null) out.set(id, stored);
          }
        }
      }
      walk(id);
    }
  };
  walk(root);
  if (derived !== undefined) settleCarriedPoses(source, root, nextRootPose, out, derived);
  return out;
}

function settleCarriedPoses<TPose>(
  carry: CarrySource<TPose>, root: NodeId, nextRootPose: TPose | undefined,
  out: Map<NodeId, TPose>, pending: Map<NodeId, { authored: TPose; shown: TPose }>,
): void {
  const { poses, composition, staged: scheduled } = carry;
  const source = carry.source!;
  const staged: PoseSource<TPose> = {
    composition,
    overrides: source.overrides,
    childrenOf: (id) => source.childrenOf(id),
    get(id) {
      const node = source.get(id);
      if (node === undefined) return undefined;
      if (id === root && nextRootPose !== undefined) return { ...node, pose: nextRootPose };
      if (out.has(id)) return { ...node, pose: out.get(id)! };
      if (scheduled?.has(id)) return { ...node, pose: scheduled.get(id)! };
      return node;
    },
    ...(source.layers === undefined ? {} : { layers: source.layers }),
  };
  const adapter: PoseAdapter<TPose> = {
    ...poses,
    getPose: (id) => {
      const node = staged.get(id as NodeId);
      return node === undefined ? poses.getPose(id) : documentPose(staged, node);
    },
  };
  const settle = (id: NodeId): void => {
    const target = pending.get(id);
    if (target === undefined) return;
    pending.delete(id);
    const node = source.get(id)!;
    for (const dep of dependencyIdsOf(node, (at) => source.childrenOf(at))) settle(dep);
    const parent = frameAtOrAbove(poses, poses.getParent(id));
    if (parent !== null) settle(parent as NodeId);
    const value = authoredPoseForWorld(staged, adapter, composition, node, target.authored, target.shown);
    if (value !== null) out.set(id, value);
  };
  for (const id of pending.keys()) settle(id);
}

/** The nodes whose stored pose is in `id`'s frame: its children, and through
 *  a child that is an envelope, that child's own. */
export function heldInFrame(
  scene: { childrenOf(id: NodeId): readonly NodeId[]; get(id: NodeId): { dependsOn?: unknown; derivePose?: unknown } | undefined },
  id: NodeId,
  skip?: (child: NodeId) => boolean,
): NodeId[] {
  const out: NodeId[] = [];
  for (const c of scene.childrenOf(id)) {
    if (skip?.(c)) continue;
    const node = scene.get(c);
    if (!node) continue;
    out.push(c);
    if (!definesFrame(node)) appendAll(out, heldInFrame(scene, c));
  }
  return out;
}
