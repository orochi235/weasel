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
