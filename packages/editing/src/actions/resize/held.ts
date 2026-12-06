/**
 * What a resized frame holds: a resize changes the box, not where the
 * contents draw, so each node stored in a written frame and not written
 * itself is re-expressed in the frame's new pose.
 */
import { heldInFrame, definesFrame } from '@weasel-js/core/engine';
import type { NodeId, Scene } from '@weasel-js/core';
import type { PoseFrame } from '@weasel-js/core/engine';

/** A node held in place: the frame it is stored in, where it draws, and its
 *  stored pose at press. */
export interface HeldNode {
  readonly frame: NodeId;
  readonly world: unknown;
  readonly from: unknown;
}

/** The nodes stored in a frame among `writeIds` that the resize does not write. */
export function captureHeld(
  scene: Scene<unknown, string, unknown>,
  writeIds: readonly NodeId[],
  poseFrame: PoseFrame<unknown>,
): Map<NodeId, HeldNode> {
  const held = new Map<NodeId, HeldNode>();
  if (poseFrame.pc.closure === 'identity') return held;
  const writing = new Set(writeIds);
  for (const frame of writeIds) {
    const node = scene.get(frame);
    if (!node || !definesFrame(node)) continue;
    for (const id of heldInFrame(scene, frame)) {
      if (writing.has(id) || held.has(id)) continue;
      held.set(id, { frame, world: poseFrame.world(id), from: scene.get(id)!.pose });
    }
  }
  return held;
}

/** `previews` with each held node posed in its frame's previewed pose, so it
 *  stays where it drew. One in a frame that is singular, where it drew flat and
 *  no stored pose keeps it, keeps its stored pose. */
export function holdInPlace(
  previews: Map<NodeId, unknown>,
  held: ReadonlyMap<NodeId, HeldNode>,
  poseFrame: PoseFrame<unknown>,
): Map<NodeId, unknown> {
  const { compose, decompose } = poseFrame.pc;
  for (const [id, h] of held) {
    const stored = previews.get(h.frame);
    if (stored === undefined) continue;
    const above = poseFrame.parentWorld(h.frame);
    const local = decompose(poseFrame.childFrame(h.frame, above === null ? stored : compose(above, stored)), h.world);
    if (local !== null) previews.set(id, local);
  }
  return previews;
}

/** `previews` with each written node stored in another written node's frame
 *  re-posed in that frame's previewed pose, so it lands at `worlds`' pose
 *  rather than moving with its frame too. Outer frames are posed first. */
export function inWrittenFrames(
  previews: Map<NodeId, unknown>,
  worlds: ReadonlyMap<NodeId, unknown>,
  poseFrame: PoseFrame<unknown>,
): Map<NodeId, unknown> {
  const depth = (id: NodeId): number => {
    let d = 0;
    for (let f = poseFrame.frame(id); f !== null && d < 1000; f = poseFrame.frame(f)) d++;
    return d;
  };
  const nested = new Map<NodeId, HeldNode>();
  for (const id of [...worlds.keys()].sort((a, b) => depth(a) - depth(b))) {
    const frame = poseFrame.frame(id);
    if (frame !== null && previews.has(frame)) nested.set(id, { frame, world: worlds.get(id), from: previews.get(id) });
  }
  return nested.size > 0 ? holdInPlace(previews, nested, poseFrame) : previews;
}
