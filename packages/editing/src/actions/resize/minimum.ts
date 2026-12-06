import { minSizeOf, type MinSize } from '@weasel-js/core';
import type { NodeId, Scene, Bounds } from '@weasel-js/core';
import type { PoseDescriptor } from '@weasel-js/core/engine';
import { isTurned } from './boxFrame';

/**
 * The smallest the resized box may go, from each written node's
 * `data.minSize`: a lone target's own, or, for a box several share, the box
 * at which the first of them reaches its own. A turned member is held on
 * both axes by the larger of its two ratios, since the box's axes are not
 * its own. `null` when nothing written has a minimum.
 */
export function boxMinimum(
  scene: Scene<unknown, string, unknown>,
  writeIds: readonly NodeId[],
  leafBounds: readonly Bounds[],
  startWorlds: ReadonlyMap<NodeId, unknown>,
  box: Bounds,
  sharedBox: boolean,
  geometryOf: (id: NodeId) => PoseDescriptor<unknown>,
): MinSize | null {
  if (!sharedBox) return minSizeOf(scene.get(writeIds[0])?.data);
  let sx = 0;
  let sy = 0;
  writeIds.forEach((id, i) => {
    const min = minSizeOf(scene.get(id)?.data);
    const leaf = leafBounds[i];
    if (!min || !leaf) return;
    // A member stored flipped is held by its size, as a lone one is.
    const rx = leaf.width !== 0 ? min.width / Math.abs(leaf.width) : 0;
    const ry = leaf.height !== 0 ? min.height / Math.abs(leaf.height) : 0;
    const turned = isTurned(geometryOf(id), startWorlds.get(id));
    sx = Math.max(sx, turned ? Math.max(rx, ry) : rx);
    sy = Math.max(sy, turned ? Math.max(rx, ry) : ry);
  });
  if (sx === 0 && sy === 0) return null;
  return { width: sx * box.width, height: sy * box.height };
}
