/**
 * A counter that moves whenever a node is drawn somewhere new without the
 * scene's version saying so: under a gesture's preview, or a caller's `getPose`.
 */
import { samePoseValue } from '@weasel-js/core';
import type { MaskScene } from './outlineMask';
import type { ShapeOutlineReads } from './shapeOutline';

/** What {@link createPoseWatch} reads each frame. */
export type PoseWatchReads = Pick<ShapeOutlineReads, 'poseOf' | 'unversioned'> & { scene: MaskScene };

/**
 * A watch over every node's pose, compared by value and read once a call. It
 * reads none while `unversioned` is unset, where the version covers them all.
 * A pose is replaced rather than written to, as the outline memos take it.
 */
export function createPoseWatch(): (reads: PoseWatchReads) => number {
  let epoch = 0;
  let seen: unknown[] | null = null;
  return ({ scene, poseOf, unversioned }) => {
    if (!unversioned) {
      if (seen) epoch++;
      seen = null;
      return epoch;
    }
    const last = seen;
    seen = scene.renderOrderNodes().map(({ id }) => poseOf(id));
    if (last?.length !== seen.length || !seen.every((pose, i) => samePoseValue(last[i], pose))) epoch++;
    return epoch;
  };
}
