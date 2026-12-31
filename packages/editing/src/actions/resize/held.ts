/**
 * What a resized frame holds: a resize changes the box, not where the
 * contents draw, so each node stored in a written frame and not written
 * itself is re-expressed in the frame's new pose.
 */
import { composesFrames, heldInFrame, definesFrame, scenePoseFrame } from '@weasel-js/core/engine';
import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { PoseFrame } from '@weasel-js/core/engine';
import type { ResizePlace } from './session';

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

/** `ids` with each node after the frames it is stored in. */
export function outermostFirst(poseFrame: PoseFrame<unknown>, ids: readonly NodeId[]): readonly NodeId[] {
  if (ids.length < 2 || !composesFrames(poseFrame.pc)) return ids;
  const depths = new Map<NodeId, number>();
  for (const id of ids) {
    let d = 0;
    for (let f = poseFrame.frame(id); f !== null && d < 1000; f = poseFrame.frame(f)) d++;
    depths.set(id, d);
  }
  return [...ids].sort((a, b) => depths.get(a)! - depths.get(b)!);
}

/** The stored poses that draw each written node at its pose in `worlds` and
 *  each held node where it drew, a written one as `store` rewrites it. Frames
 *  settle before what is stored in them, so every pose is expressed in the pose
 *  its frame ends at. A node in a singular frame, where no stored pose keeps it,
 *  is left out and keeps the pose it had. `frame` reads world through the
 *  result. */
export function settle(
  place: Pick<ResizePlace, 'scene' | 'held' | 'startPoses'>,
  worlds: ReadonlyMap<NodeId, unknown>,
  store: (id: NodeId, pose: unknown) => unknown,
): { poses: Map<NodeId, unknown>; frame: PoseFrame<unknown> } {
  const { held, startPoses } = place;
  const poses = new Map<NodeId, unknown>();
  // Every node visited, where `poses` has only those that could be posed: an override left from the last
  // move would answer for the others.
  const changed = new Map<string, unknown>();
  const frame = scenePoseFrame(place.scene, changed);
  for (const id of outermostFirst(frame, [...worlds.keys(), ...held.keys()])) {
    const h = held.get(id);
    const local = h && !poses.has(h.frame) ? null : frame.local(id, h ? h.world : worlds.get(id));
    if (local === null) {
      changed.set(id, h ? h.from : startPoses.get(id));
      continue;
    }
    const pose = h ? local : store(id, local);
    changed.set(id, pose);
    poses.set(id, pose);
  }
  return { poses, frame };
}
