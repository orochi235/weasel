import type { InvocationCtx, OngoingOverlay } from '@weasel-js/routing';
import { pointerStateOf, quantizedPreview } from '@weasel-js/core';
import type { NodeId, GestureReaders } from '@weasel-js/core';
import { rebaseLocalPose, sceneViewPoseAdapter, type BehaviorResult } from '@weasel-js/core/engine';
import type { CursorSpec } from '@weasel-js/cursor';
import { draggedStoredPose } from './delta';
import { snappedDelta } from './dragSnap';
import { openDrop } from './dropClaim';
import type { MoveDelta, MoveFrame, MoveSession } from './session';

/** Each behavior's answer folded over the drag `(dx, dy)`, every one told where those before it leave each
 *  dragged id. `shown` is where they leave each, stored; `others` is what they posed that the drag does not move. */
function foldBehaviors(
  session: MoveSession,
  readers: GestureReaders,
  moveCtx: InvocationCtx,
  dx: number,
  dy: number,
): { delta: MoveDelta; shown: ReadonlyMap<NodeId, unknown>; others: Map<NodeId, unknown>; opaque: Set<NodeId>; overlays: OngoingOverlay[]; cursor?: CursorSpec } {
  const others = new Map<NodeId, unknown>();
  const opaque = new Set<NodeId>();
  const overlays: OngoingOverlay[] = [];
  const gctx = session.gestureCtx;
  gctx.modifiers = { ...moveCtx.modifiers };
  gctx.pointer = pointerStateOf(moveCtx.drag!.current, moveCtx);
  gctx.view = readers.view();
  gctx.plane = readers.plane();
  let delta: MoveDelta = { dx, dy, posed: new Map() };
  let shown = new Map<NodeId, unknown>();
  const stand = (next: MoveDelta): void => {
    delta = next;
    session.folding.delta = next;
    shown = new Map();
    for (const [id, ori] of session.startPoses) shown.set(id, draggedStoredPose(session, id, ori, next));
    gctx.current = new Map<string, unknown>(shown);
  };
  stand(delta);
  let cursor: CursorSpec | undefined;
  openDrop(gctx);
  for (const b of session.behaviors) {
    const r: BehaviorResult<unknown> | void = b.onMove?.(gctx, { kind: 'translate', dx: delta.dx, dy: delta.dy });
    if (!r) continue;
    const to = r.transform ?? delta;
    const posed = new Map(delta.posed);
    let posing = false;
    for (const [id, pose] of (r.poses ?? []) as Iterable<[NodeId, unknown]>) {
      if (!session.startPoses.has(id)) others.set(id, pose);
      else if (!session.carried.has(id)) {
        posed.set(id, { pose, dx: to.dx, dy: to.dy });
        posing = true;
      }
    }
    if (r.opaque) for (const id of r.opaque) opaque.add(id as NodeId);
    if (r.overlays) overlays.push(...r.overlays);
    if (r.cursor !== undefined) cursor = r.cursor;
    if (r.transform || posing) stand({ dx: to.dx, dy: to.dy, posed });
    if (r.snap !== undefined) gctx.snap = r.snap;
  }
  return { delta, shown, others, opaque, overlays, ...(cursor !== undefined ? { cursor } : {}) };
}

/** The ids among `others` whose frame holds something dragged, and each dragged pose of `shown` as it is stored while
 *  they stand where `others` puts them, so what is dragged stays where the drag has it. */
function heldApart(
  session: MoveSession, shown: ReadonlyMap<NodeId, unknown>, others: ReadonlyMap<NodeId, unknown>,
): { holders: Set<NodeId>; stored: Map<NodeId, unknown> } {
  const { scene, pc } = session;
  const holders = new Set<NodeId>();
  const stored = new Map(shown);
  if (others.size === 0) return { holders, stored };
  const base = sceneViewPoseAdapter(scene);
  const posed = { ...base, getPose: (id: string) => others.get(id as NodeId) ?? base.getPose(id) };
  for (const [id, pose] of shown) {
    const frame = session.frames.get(id);
    if (frame === undefined || session.carried.has(id)) continue;
    let within = false;
    for (let at = scene.get(id)?.parent ?? null; at !== null; at = scene.get(at)?.parent ?? null) {
      if (!others.has(at)) continue;
      holders.add(at);
      within = true;
    }
    if (!within) continue;
    const to = rebaseLocalPose(posed, pc.compose(frame.frameWorld, pose), scene.get(id)!.parent, pc.compose, pc.decompose);
    if (to !== null) stored.set(id, to);
  }
  return { holders, stored };
}

/** One move's delta and previews: where the pointer and the behaviors take every displaced id, and whatever else
 *  the behaviors posed. */
export function nextFrame(session: MoveSession, readers: GestureReaders, moveCtx: InvocationCtx): MoveFrame {
  const snapped = snappedDelta(session, moveCtx);
  const { delta, shown, others, opaque, overlays, cursor } = foldBehaviors(session, readers, moveCtx, snapped.dx, snapped.dy);

  // The delta stays in the frame — no scene writes, no history entries.
  // Every displaced id's pose (roots + cascade), published to the scene's
  // overrides by the action.
  const previews = new Map<NodeId, unknown>();
  const { holders, stored } = heldApart(session, shown, others);
  for (const [id, pose] of [...stored, ...others]) {
    previews.set(id, quantizedPreview(session.scene, id, pose));
  }
  const pointer = moveCtx.drag!.delta;
  return { delta, dragged: pointer.x !== 0 || pointer.y !== 0, previews, holders, opaque, overlays, ...(cursor !== undefined ? { cursor } : {}) };
}
