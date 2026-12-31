import type { MutableGestureContext } from '../mutableGestureContext';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { pointerStateOf, carryPose, planeOf, quantizedPreview } from '@weasel-js/core';
import type { GestureReaders } from '@weasel-js/core';
import { wrapAngle } from '@weasel-js/geom';
import { snapMods, translatePoseViaDescriptor, type PoseDescriptor } from '@weasel-js/core/engine';
import type { GestureContext, RotateBehavior, RotateProposed } from '@weasel-js/core/engine';
import type { RotateFrame, RotateSession, Turn, TurnOrigin } from './session';

/** `origin` turned by `delta` radians, its center orbiting `pivot` when one
 *  is given. */
function turnPose(
  d: PoseDescriptor<unknown>,
  origin: TurnOrigin,
  delta: number,
  pivot: { x: number; y: number } | null,
): unknown {
  const rotated = d.withRotation!(origin.world, origin.rotation + delta);
  if (!pivot) return rotated;
  const cos = Math.cos(delta);
  const sin = Math.sin(delta);
  const ox = origin.center.x - pivot.x;
  const oy = origin.center.y - pivot.y;
  const nx = pivot.x + ox * cos - oy * sin;
  const ny = pivot.y + ox * sin + oy * cos;
  return translatePoseViaDescriptor(rotated, nx - origin.center.x, ny - origin.center.y, d);
}

/** Each rotated node's world pose turned by `delta`. */
export function turnedWorlds(turn: Turn, delta: number): Map<NodeId, unknown> {
  const out = new Map<NodeId, unknown>();
  for (const [id, origin] of turn.origins) {
    const pivot = turn.useUnionPivot ? turn.pivot : turn.orbits.get(id) ?? null;
    out.set(id, turnPose(turn.descriptorOf(id), origin, delta, pivot));
  }
  return out;
}

/** Write the poses a turn by `delta` gives into `gctx.current`. */
export function syncGestureCurrent(
  gctx: MutableGestureContext<GestureContext<unknown>>,
  turn: Turn,
  delta: number,
): Map<NodeId, unknown> {
  const turned = turnedWorlds(turn, delta);
  gctx.current = turned as Map<string, unknown>;
  return turned;
}

/** The pointer's delta as the behaviors reshape it. */
function shapeDelta(
  turn: Turn,
  behaviors: readonly RotateBehavior<unknown>[],
  gctx: MutableGestureContext<GestureContext<unknown>>,
  readers: GestureReaders,
  moveCtx: InvocationCtx,
  raw: number,
): number {
  gctx.modifiers = { ...moveCtx.modifiers };
  gctx.pointer = pointerStateOf(moveCtx.world, moveCtx);
  gctx.view = readers.view();
  gctx.plane = readers.plane();
  const primary = turn.origins.keys().next().value as NodeId;
  const originRotation = turn.origins.get(primary)?.rotation ?? 0;
  let delta = raw;
  let proposed: RotateProposed<unknown> = {
    pose: syncGestureCurrent(gctx, turn, raw).get(primary),
    rotation: originRotation + raw,
  };
  for (const b of behaviors) {
    const r = b.onMove?.(gctx, proposed);
    if (!r || (r.rotation === undefined && r.pose === undefined)) continue;
    // A pose whose rotation the descriptor cannot read leaves the angle as proposed.
    const rotation = r.rotation ?? turn.descriptorOf(primary).getRotation?.(r.pose) ?? proposed.rotation;
    delta = rotation - originRotation;
    proposed = { pose: syncGestureCurrent(gctx, turn, delta).get(primary), rotation };
  }
  return delta;
}

/** Every rotated id's stored pose under a turn by `delta`, as the scene's quantize rule stores it; none at zero. */
export function storedPreviews(
  session: Pick<RotateSession, 'scene' | 'turn' | 'poseFrame' | 'view'>,
  delta: number,
): Map<NodeId, unknown> {
  const previews = new Map<NodeId, unknown>();
  if (delta === 0) return previews;
  for (const [id, turned] of turnedWorlds(session.turn, delta)) {
    const layer = session.scene.get(id)?.layer;
    const own = layer === undefined ? null : planeOf(session.view, layer);
    const stored = session.poseFrame.local(id, carryPose(session.turn.descriptorOf(id), turned, own));
    // A node in a singular frame, which no stored pose turns, is left as it is.
    if (stored === null) continue;
    previews.set(id, quantizedPreview(session.scene, id, stored));
  }
  return previews;
}

/** One move's delta and previews: the pointer's angle since press, continued
 *  from the last frame's `prevSwept`, as the
 *  snap session and then the behaviors shaped it, and every rotated id's stored pose under it. */
export function nextFrame(
  session: RotateSession, readers: GestureReaders, moveCtx: InvocationCtx, prevSwept: number,
): RotateFrame {
  const { pivot } = session.turn;
  const pointerAngle = Math.atan2(moveCtx.world.y - pivot.y, moveCtx.world.x - pivot.x);
  const raw = prevSwept + wrapAngle(pointerAngle - session.startPointerAngle - prevSwept);
  const snapped = session.snap.angle(session.theta0 + raw, snapMods(moveCtx)).theta - session.theta0;
  const delta = session.behaviors.length > 0
    ? shapeDelta(session.turn, session.behaviors, session.gestureCtx, readers, moveCtx, snapped)
    : snapped;
  return { swept: raw, delta, previews: storedPreviews(session, delta) };
}
