import type { NodeId, Scene, Op } from '@weasel-js/core';
import { translateNodeOps } from '@weasel-js/core';
import { translatePoseViaDescriptor, definesFrame, type PoseDescriptor } from '@weasel-js/core/engine';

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
 * envelope's members) moves in that frame by the ancestor's landed pose less
 * its document pose. A descendant `ops` already writes, or that a frame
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
  const shifts = new Map<NodeId, { dx: number; dy: number }>();
  const walk = (at: NodeId, shift: { dx: number; dy: number }): void => {
    for (const id of scene.childrenOf(at)) {
      const node = scene.get(id);
      if (!node || landed.has(id)) continue;
      shifts.set(id, shift);
      if (!definesFrame(node)) walk(id, shift);
    }
  };
  for (const [root, { from, to }] of landed) {
    const node = scene.get(root);
    if (from === undefined || to === undefined || !node || definesFrame(node)) continue;
    const d = descriptorOf(root);
    const a = d.getBounds(from);
    const b = d.getBounds(to);
    if (b.x !== a.x || b.y !== a.y) walk(root, { dx: b.x - a.x, dy: b.y - a.y });
  }
  return translateNodeOps(scene, shifts.keys(), (id) => shifts.get(id) ?? null, descriptorOf, undefined, label);
}
