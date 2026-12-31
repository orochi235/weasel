import { translatePoseViaDescriptor, childFrameAt, composeWorldPose, type PoseAdapter, type PoseDescriptor } from '@weasel-js/core/engine';
import { pathContainsPoint, rectContainsPointHalfOpen } from '@weasel-js/geom';
import type { ClipBearing, Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import type { PoseComposition, ContainerBounds, LayoutDragged } from '@weasel-js/core/engine';
import { ownClipOf, strategyView, type StrategyView } from '@weasel-js/core';
import * as ops from '@weasel-js/core/ops';

/** `pose`'s box as `g` measures it, and nothing else of it. */
export function boxOf(g: PoseDescriptor<unknown>, pose: unknown): ContainerBounds {
  const b = g.getBounds(pose);
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}

/** Container `id`'s content box in `view`'s space: its body at world `pose` moved by its scroll offset, the
 *  `LayoutContainer.bounds` every strategy hook is handed, so the slots it places agree with its children as
 *  they are shown. */
export function contentBoxOf(
  g: PoseDescriptor<unknown>, view: StrategyView<unknown>, adapter: PoseAdapter<unknown>, id: string, pose: unknown,
): ContainerBounds {
  return boxOf(g, view.toStrategy(childFrameAt(adapter, id, pose)));
}

/** A container at world `pose` as its strategy's drag hooks see it: upright,
 *  the way the layout pass shows it to `childPoses`, `arrive` and `depart`.
 *  `null` when `pose` is singular, as a container scaled to nothing is. */
export function containerView(
  pc: PoseComposition<unknown>, g: PoseDescriptor<unknown>, pose: unknown,
): StrategyView<unknown> | null {
  return strategyView(
    pose,
    pc,
    (p) => boxOf(g, p),
    (p, from, to) => translatePoseViaDescriptor(p, to.x - from.x, to.y - from.y, g),
  );
}

/** A dragged child's poses in `view`'s space. */
export function draggedInView(view: StrategyView<unknown>, arg: LayoutDragged<unknown>): LayoutDragged<unknown> {
  if (!view.turned) return arg;
  return { ...arg, originPose: view.toStrategy(arg.originPose), pose: view.toStrategy(arg.pose) };
}

/** World `point` in `view`'s space, carried there as the center of `pose`
 *  (measured by `g`) moved onto it. */
export function viewContainsPoint(
  view: StrategyView<unknown>, g: PoseDescriptor<unknown>, pose: unknown, point: { x: number; y: number },
): { x: number; y: number } {
  if (!view.turned) return point;
  const b = g.getBounds(pose);
  const moved = translatePoseViaDescriptor(pose, point.x - (b.x + b.width / 2), point.y - (b.y + b.height / 2), g);
  const s = g.getBounds(view.toStrategy(moved));
  return { x: s.x + s.width / 2, y: s.y + s.height / 2 };
}

/** A transform op a strategy answered in `view`'s space, in world. */
export function opInWorld(view: StrategyView<unknown>, op: Op): Op {
  if (!view.turned || op.name !== 'transform') return op;
  const a = op.args as { id: string; from: unknown; to: unknown; label?: string; coalesceKey?: string };
  return ops.setPose<unknown>({ ...a, from: view.toWorld(a.from), to: view.toWorld(a.to) });
}

/** Whether world `point` falls in the box of a node at world `pose`, measured upright in the node's own frame,
 *  so a turned node holds what its drawn box covers rather than what its unturned box does. */
export function poseHoldsPoint(
  pc: PoseComposition<unknown>, g: PoseDescriptor<unknown>, pose: unknown, point: { x: number; y: number },
): boolean {
  const view = containerView(pc, g, pose);
  if (view === null) return false;
  const at = viewContainsPoint(view, g, pose, point);
  return rectContainsPointHalfOpen(view.bounds, at.x, at.y);
}

/** Whether what node `id` holds can be seen at world `point`, in `id`'s plane: true unless its own clip
 *  (`clip: 'outline'`, `clipFromPose`) leaves the point out. A drop hit test that passes a node failing this
 *  passes over its whole subtree, which is not drawn there. */
export function clipShows(
  scene: Scene<unknown, string, unknown>, adapter: PoseAdapter<unknown>, id: NodeId, point: { x: number; y: number },
): boolean {
  const node = scene.get(id);
  if (node === undefined) return false;
  // A drag asks this of every node in the scene, so one with no clip is not placed in world to find that out.
  if (node.clip === undefined && (node as ClipBearing<unknown>).clipFromPose === undefined) return true;
  const clip = ownClipOf(node as ClipBearing<unknown>, composeWorldPose(adapter, id as string, scene.composition.compose));
  return clip === null || pathContainsPoint(clip, point.x, point.y);
}
