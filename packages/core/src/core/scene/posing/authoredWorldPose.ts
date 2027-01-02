import type { NodeId } from '../types';
import { dependencyIdsOf } from '../derived/dependents';
import { documentPose, type PosedNode, type PoseSource } from './effectivePose';
import { sameValue } from './sameValue';
import { composeWorldPose, rebaseLocalPose, type PoseAdapter, type PoseComposition } from './composeFrame';

/** Compose an authored pose through its live parent frames. */
export function authoredWorldPose<TPose>(
  adapter: PoseAdapter<TPose>, composition: PoseComposition<TPose>, id: string, pose: TPose,
): TPose {
  return composeWorldPose({ ...adapter, getPose: (at) => at === id ? pose : adapter.getPose(at) }, id, composition.compose);
}

/** Rebase an authored fallback only when the derivation still displays the requested world pose. */
export function authoredPoseForWorld<TPose>(
  source: PoseSource<TPose>,
  poses: PoseAdapter<TPose>,
  composition: PoseComposition<TPose>,
  node: PosedNode<TPose>,
  authored: TPose,
  shown: TPose,
): TPose | null {
  const { compose, decompose } = composition;
  const candidate = rebaseLocalPose(poses, authored, node.parent ?? null, compose, decompose);
  if (candidate === null || sameValue(candidate, node.pose) || node.derivePose === undefined) return candidate;
  const derived = documentPose(source, { ...node, pose: candidate });
  return sameValue(authoredWorldPose(poses, composition, node.id, derived), shown) ? candidate : null;
}

export interface PlacementPose<TPose = unknown> {
  readonly shown: TPose;
  readonly authored: TPose;
}

export function settleDerivedPoses<TPose>(
  scene: PoseSource<TPose> & { composition: PoseComposition<TPose>; setPose(id: NodeId, pose: TPose): void },
  poses: PoseAdapter<TPose>,
  pending: Map<NodeId, PlacementPose<TPose>>,
): void {
  const settle = (id: NodeId): void => {
    const at = pending.get(id);
    if (at === undefined) return;
    pending.delete(id);
    const node = scene.get(id)!;
    if (node.parent != null) settle(node.parent);
    for (const dep of dependencyIdsOf(node, (id) => scene.childrenOf(id))) settle(dep);
    const local = authoredPoseForWorld(scene, poses, scene.composition, node, at.authored, at.shown);
    if (local !== null && !sameValue(local, node.pose)) scene.setPose(id, local);
  };
  for (const id of pending.keys()) settle(id);
}
