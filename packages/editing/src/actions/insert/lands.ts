import { AUTO_POSE_DESCRIPTOR, composeChildFrame, composesFrames, insertPreviewExtent, sceneViewPoseAdapter } from '@weasel-js/core/engine';
import { outputGridOf, poseDescriptorForNode, quantizedShape } from '@weasel-js/core';
import type { Scene, InsertDep, InsertEnds, InsertExtras, PoseDescriptor } from '@weasel-js/core/engine';
import type { Bounds, NodeId } from '@weasel-js/core';

/**
 * Where an insert's shape lands when the scene's quantize rule moves it off
 * the box the drag made, for the preview's `lands`: the node the `insert` dep
 * would make, as `stored` commits it, its data included. Each node is measured
 * through `descriptor`'s own descriptor for it, so a rule that moves only data
 * shows when the descriptor reads data. `undefined` when the rule changes
 * nothing it measures, the scene has no grid, or the dep cannot say what it would make.
 */
export function insertLanding(
  scene: Scene<unknown, string, unknown>,
  dep: Pick<InsertDep, 'peek'>,
  bounds: Bounds,
  extras: InsertExtras,
  ends?: InsertEnds,
  /** The container the node lands in, whose frame its stored pose is in. */
  parent: NodeId | null = null,
  descriptor: PoseDescriptor<unknown> = AUTO_POSE_DESCRIPTOR,
): Bounds | undefined {
  if (!scene.quantize?.stored || !outputGridOf(scene)) return undefined;
  const node = dep.peek?.(bounds, extras, ends);
  if (!node) return undefined;
  const stored = quantizedShape(scene, node);
  if (stored === node) return undefined;
  const world = worldOf(scene, parent);
  const measure = (n: { data: unknown; pose: unknown }) => poseDescriptorForNode(descriptor, { ...node, ...n }).getBounds(world(n.pose));
  const from = measure(node);
  const to = measure(stored);
  if (from.x === to.x && from.y === to.y && from.width === to.width && from.height === to.height) return undefined;
  const made = insertPreviewExtent({ shape: extras.kind, bounds, extras }).bounds;
  return {
    x: made.x + to.x - from.x,
    y: made.y + to.y - from.y,
    width: made.width + to.width - from.width,
    height: made.height + to.height - from.height,
  };
}

/** A pose stored under `parent`, as the world sees it. */
function worldOf(scene: Scene<unknown, string, unknown>, parent: NodeId | null): (local: unknown) => unknown {
  const composition = scene.composition;
  if (parent === null || composition === undefined || !composesFrames(composition)) return (p) => p;
  const frame = composeChildFrame(sceneViewPoseAdapter(scene), parent, composition.compose);
  return (p) => composition.compose(frame, p);
}
