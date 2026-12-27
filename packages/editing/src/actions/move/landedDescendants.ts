import type { NodeId, Scene, Op } from '@weasel-js/core';
import { translateNodeOps } from '@weasel-js/core';
import { translatePoseViaDescriptor, composesFrames, definesFrame, type PoseComposition, type PoseDescriptor } from '@weasel-js/core/engine';
import * as coreOps from '@weasel-js/core/ops';

/** `pose`, stored beside a root at `from`, where it sat on that root once the root is at `to`. `null` when `from`
 *  is singular. `pose` and `from` share a frame, and the answer is in `to`'s. */
export function riddenPose(pc: PoseComposition<unknown>, { from, to }: { from: unknown; to: unknown }, pose: unknown): unknown {
  const onRoot = pc.decompose(from, pose);
  return onRoot === null ? null : pc.compose(to, onRoot);
}

/** Whether a root landing under `parent` keeps what rides on it by {@link riddenPose}, turn and scale included,
 *  rather than by a translation in the frame both stay in. */
export function reframes(scene: Scene<unknown, string, unknown>, root: NodeId, parent: string | null): boolean {
  return composesFrames(scene.composition) && parent !== (scene.get(root)?.parent ?? null);
}

/** What a move gesture captured at its start, as this pass reads it. */
export interface LandedDescendantsInput {
  scene: Scene<unknown, string, unknown>;
  /** Each node's own descriptor, the one its pose is measured and moved by. */
  descriptorOf: (id: NodeId) => PoseDescriptor<unknown>;
  /** Start pose of every root and descendant, as shown at the press. */
  startPoses: ReadonlyMap<NodeId, unknown>;
  /** How far each node caught mid-glide was shown from its document pose. */
  caught?: ReadonlyMap<NodeId, { dx: number; dy: number }>;
  label: string;
}

/**
 * Ops that bring along the descendants of every node `ops` transforms. A
 * layout drop or a behavior places a dragged root somewhere the drag delta
 * does not describe, and a layout shifts siblings to make room, so each
 * descendant stored in the same frame as its nearest transformed ancestor (an
 * envelope's members, or any group's in a scene of world poses) moves in that
 * frame by the ancestor's landed pose less its document pose; when `ops` also reparents the ancestor, it is stored in
 * the frame the ancestor moves into, where it sat on the ancestor before. A descendant `ops` already writes, or that a frame
 * under the ancestor carries, is left alone.
 */
export function landedDescendantOps(input: LandedDescendantsInput, ops: readonly Op[]): Op[] {
  const { scene, descriptorOf, startPoses, caught, label } = input;
  const documentStart = (id: NodeId): unknown => {
    const shown = startPoses.get(id);
    const c = caught?.get(id);
    return shown === undefined || c === undefined ? shown : translatePoseViaDescriptor(shown, -c.dx, -c.dy, descriptorOf(id));
  };
  const landed = new Map<NodeId, { from: unknown; to: unknown }>();
  for (const op of ops) {
    if (op.name !== 'transform') continue;
    const a = op.args as { id: string; from: unknown; to: unknown };
    const id = a.id as NodeId;
    landed.set(id, { from: landed.get(id)?.from ?? documentStart(id) ?? a.from, to: a.to });
  }
  const into = new Map<NodeId, string | null>();
  for (const op of ops) {
    const a = op.args as { id: string; toParentId?: string | null };
    if (op.name === 'reparent' && a.toParentId !== undefined) into.set(a.id as NodeId, a.toParentId);
  }
  const carries = (node: Parameters<typeof definesFrame>[0]): boolean => composesFrames(scene.composition) && definesFrame(node);
  const shifts = new Map<NodeId, { dx: number; dy: number }>();
  const walk = (at: NodeId, shift: { dx: number; dy: number }): void => {
    for (const id of scene.childrenOf(at)) {
      const node = scene.get(id);
      if (!node || landed.has(id)) continue;
      shifts.set(id, shift);
      if (!carries(node)) walk(id, shift);
    }
  };
  const reframed: Op[] = [];
  for (const [root, { from, to }] of landed) {
    const node = scene.get(root);
    if (from === undefined || to === undefined || !node || carries(node)) continue;
    const parent = into.get(root);
    if (parent !== undefined && reframes(scene, root, parent)) {
      reframed.push(...reframedOps(scene, root, { from, to }, landed, label));
      continue;
    }
    const d = descriptorOf(root);
    const a = d.getBounds(from);
    const b = d.getBounds(to);
    if (b.x !== a.x || b.y !== a.y) walk(root, { dx: b.x - a.x, dy: b.y - a.y });
  }
  return [...reframed, ...translateNodeOps(scene, shifts.keys(), (id) => shifts.get(id) ?? null, descriptorOf, undefined, label)];
}

/**
 * The ops that keep what shares `root`'s frame where it sits on `root` as `root` moves into another parent: each
 * such descendant gets the pose there that holds it where it was on `root` once `root` lands at `to`. One a frame
 * under it carries rides that frame; one `landed` writes is left alone.
 */
function reframedOps(
  scene: Scene<unknown, string, unknown>,
  root: NodeId,
  pose: { from: unknown; to: unknown },
  landed: ReadonlyMap<NodeId, unknown>,
  label: string,
): Op[] {
  const ops: Op[] = [];
  const walk = (at: NodeId): void => {
    for (const id of scene.childrenOf(at)) {
      const node = scene.get(id);
      if (!node || landed.has(id)) continue;
      const to = riddenPose(scene.composition, pose, node.pose);
      if (to !== null) ops.push(coreOps.setPose<unknown>({ id: id as string, from: node.pose, to, label }));
      if (!definesFrame(node)) walk(id);
    }
  };
  walk(root);
  return ops;
}
