import type { InvocationCtx, OngoingOverlay } from '@weasel-js/routing';
import { pointerStateOf, quantizedPreview } from '@weasel-js/core';
import type { NodeId, GestureReaders } from '@weasel-js/core';
import { translatePoseViaDescriptor, type BehaviorResult, type GroupTransform } from '@weasel-js/core/engine';
import type { CursorSpec } from '@weasel-js/cursor';
import { draggedStoredPose } from './delta';
import { snappedDelta } from './dragSnap';
import { openDrop } from './dropClaim';
import { reframes, riddenPose } from './landedDescendants';
import type { MoveFrame, MoveSession } from './session';

function foldBehaviors(
  session: MoveSession,
  readers: GestureReaders,
  moveCtx: InvocationCtx,
  dx: number,
  dy: number,
): { dx: number; dy: number; posed: Map<NodeId, unknown>; opaque: Set<NodeId>; overlays: OngoingOverlay[]; cursor?: CursorSpec } {
  const posed = new Map<NodeId, unknown>();
  const opaque = new Set<NodeId>();
  const overlays: OngoingOverlay[] = [];
  const gctx = session.gestureCtx;
  gctx.modifiers = { ...moveCtx.modifiers };
  gctx.pointer = pointerStateOf(moveCtx.drag!.current, moveCtx);
  gctx.view = readers.view();
  gctx.plane = readers.plane();
  // Each behavior reads `current` at the transform it is handed.
  const place = (t: { dx: number; dy: number }): void => {
    const current = new Map<string, unknown>();
    for (const [id, ori] of session.startPoses) current.set(id as string, draggedStoredPose(session, id, ori, t.dx, t.dy));
    gctx.current = current;
  };
  place({ dx, dy });
  let transform: GroupTransform = { kind: 'translate', dx, dy };
  let cursor: CursorSpec | undefined;
  openDrop(gctx);
  for (const b of session.behaviors) {
    const r: BehaviorResult<unknown> | void = b.onMove?.(gctx, transform);
    if (!r) continue;
    if (r.poses) for (const [id, pose] of r.poses) posed.set(id as NodeId, pose);
    if (r.opaque) for (const id of r.opaque) opaque.add(id as NodeId);
    if (r.overlays) overlays.push(...r.overlays);
    if (r.cursor !== undefined) cursor = r.cursor;
    if (r.transform) {
      transform = r.transform;
      place(transform);
    }
    if (r.snap !== undefined) gctx.snap = r.snap;
  }
  return { dx: transform.dx, dy: transform.dy, posed, opaque, overlays, ...(cursor !== undefined ? { cursor } : {}) };
}

/** `id`'s stored pose as it rides `root`, shown at `posed`, into the container `into`: where the drop puts it. */
function riddenInto(session: MoveSession, into: string, root: NodeId, posed: unknown, id: NodeId): unknown {
  const { scene, pc, startPoses, gestureCtx: { frames } } = session;
  const from = startPoses.get(root);
  const start = startPoses.get(id);
  const own = scene.get(root)!.layer;
  const lands = scene.get(into as NodeId)?.layer ?? own;
  if (own === lands || !frames) return riddenPose(pc, { from, to: posed }, start);
  // The root takes what it holds onto the container's layer, so the ride is measured in that layer's plane.
  const slot = frames.acrossLayers(root, frames.toWorld(root, posed), own, lands);
  const world = riddenPose(pc, { from, to: slot }, start);
  return world === null ? null : frames.toLocal(id, frames.acrossLayers(id, world, lands, scene.get(id)!.layer));
}

/** `dragged`, the pose the delta gives `id`, moved on with its nearest moved ancestor a behavior posed
 *  elsewhere: where it sat on that ancestor when a snap sends the ancestor to another parent, else as far as the
 *  ancestor was moved off its own dragged pose. An id no frame carries shares that ancestor's stored frame, so the
 *  commit lands it the same way (`landedDescendantOps`). */
function alongPosed(
  session: MoveSession, posed: ReadonlyMap<NodeId, unknown>, id: NodeId, dragged: unknown, dx: number, dy: number,
): unknown {
  let at = session.scene.get(id)?.parent ?? null;
  while (at !== null && !(posed.has(at) && session.startPoses.has(at))) at = session.scene.get(at)?.parent ?? null;
  if (at === null) return dragged;
  const into = session.gestureCtx.snap?.parentId;
  if (into !== undefined && session.outer.includes(at) && reframes(session.scene, at, into)) {
    const ridden = riddenInto(session, into, at, posed.get(at), id);
    if (ridden !== null) return ridden;
  }
  const d = session.descriptorOf(at);
  const a = d.getBounds(draggedStoredPose(session, at, session.startPoses.get(at), dx, dy));
  const b = d.getBounds(posed.get(at));
  if (a.x === b.x && a.y === b.y) return dragged;
  return translatePoseViaDescriptor(dragged, b.x - a.x, b.y - a.y, session.descriptorOf(id));
}

/** One move's delta and previews: the pointer's delta as the behaviors shaped
 *  it, every displaced id's stored pose under it, and whatever else the
 *  behaviors posed. */
export function nextFrame(session: MoveSession, readers: GestureReaders, moveCtx: InvocationCtx): MoveFrame {
  const snapped = snappedDelta(session, moveCtx);
  const { dx, dy, posed, opaque, overlays, cursor } = foldBehaviors(session, readers, moveCtx, snapped.dx, snapped.dy);

  // The delta stays in the frame — no scene writes, no history entries.
  const delta = { dx, dy };
  // Every displaced id's pose (roots + cascade), published to the scene's
  // overrides by the action.
  const previews = new Map<NodeId, unknown>();
  for (const [id, ori] of session.startPoses) {
    const dragged = draggedStoredPose(session, id, ori, dx, dy);
    const shown = session.carried.has(id) ? dragged : posed.get(id) ?? alongPosed(session, posed, id, dragged, dx, dy);
    previews.set(id, quantizedPreview(session.scene, id, shown));
  }
  for (const [id, pose] of posed) if (!session.startPoses.has(id)) previews.set(id, quantizedPreview(session.scene, id, pose));
  const pointer = moveCtx.drag!.delta;
  return { delta, dragged: pointer.x !== 0 || pointer.y !== 0, previews, opaque, overlays, ...(cursor !== undefined ? { cursor } : {}) };
}
