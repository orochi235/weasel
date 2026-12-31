import { composeWorldPose, type PoseAdapter, type PoseComposition } from './composeFrame';

/** Compose an authored pose through its live parent frames. */
export function authoredWorldPose<TPose>(
  adapter: PoseAdapter<TPose>, composition: PoseComposition<TPose>, id: string, pose: TPose,
): TPose {
  return composeWorldPose({ ...adapter, getPose: (at) => at === id ? pose : adapter.getPose(at) }, id, composition.compose);
}
