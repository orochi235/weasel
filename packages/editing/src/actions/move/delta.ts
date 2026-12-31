import type { NodeId } from '@weasel-js/routing';
import { carryPose, invertPlane, leadUnder, translatePoseViaDescriptor, type TranslateLead, planeOf } from '@weasel-js/core';
import { definesFrame, toPlane, composeWorldPose, type PoseAdapter } from '@weasel-js/core/engine';
import { movedAlong, reshapes } from './along';
import type { MoveDelta, MoveSession } from './session';
import { snapLanding } from './dragSnap';

/**
 * The world drag `(dx, dy)` as a translation of `id`'s stored pose. A pose is
 * stored in its frame, so under a turned frame the two point different ways.
 * `null` in a singular frame: no stored move follows the drag there, so the
 * node stays where it is.
 */
export function localDelta(
  session: MoveSession,
  id: NodeId,
  dx0: number,
  dy0: number,
): { dx: number; dy: number } | null {
  const { dx, dy } = planeDelta(session, id, dx0, dy0);
  const f = session.frames.get(id);
  if (f === undefined) return { dx, dy };
  const { pc } = session;
  const d = session.descriptorOf(id);
  const fromPose = pc.decompose(f.frameWorld, f.world);
  const toPose = pc.decompose(f.frameWorld, translatePoseViaDescriptor(f.world, dx, dy, d, leadFor(session, id, dx0, dy0)));
  if (fromPose === null || toPose === null) return null;
  const from = d.getBounds(fromPose);
  const to = d.getBounds(toPose);
  return { dx: to.x - from.x, dy: to.y - from.y };
}

interface MoveLead {
  readonly dx0: number;
  readonly dy0: number;
  /** The lead's own delta, as its layer's plane measures the drag. */
  readonly dx: number;
  readonly dy: number;
  readonly lead: TranslateLead<unknown> | null;
  /** The snap's landing for `(dx0, dy0)` the lead was made with, which can change with the delta held still. */
  readonly landing: unknown;
}

const leads = new WeakMap<MoveSession, MoveLead>();

/** The move's first root, at press and dragged by `(dx0, dy0)`, in world
 *  space. Kept for the last drag asked about, since every id asks per frame. */
function moveLead(session: MoveSession, dx0: number, dy0: number): MoveLead {
  const last = leads.get(session);
  const snapped = snapLanding(session, dx0, dy0);
  if (last && last.dx0 === dx0 && last.dy0 === dy0 && last.landing === snapped) return last;
  const id = session.ids.find((r) =>
    session.startPoses.has(r) && !session.carried.has(r) && !session.caught.has(r));
  let next: MoveLead = { dx0, dy0, dx: dx0, dy: dy0, lead: null, landing: snapped };
  if (id !== undefined) {
    const from = session.frames.get(id)?.world ?? session.startPoses.get(id);
    const { dx, dy } = planeDelta(session, id, dx0, dy0);
    // A landing is the snap's answer for the drag as the edited plane measured it.
    const landing = dx === dx0 && dy === dy0 ? snapped : undefined;
    const to = translatePoseViaDescriptor(from, dx, dy, session.descriptorOf(id), undefined, landing);
    next = { dx0, dy0, dx, dy, lead: { from, to }, landing: snapped };
  }
  leads.set(session, next);
  return next;
}

/** How the drag `(dx0, dy0)` moves the move's first root, in world space; undefined with none to lead. */
export function worldLeadOf(session: MoveSession, dx0: number, dy0: number): TranslateLead<unknown> | undefined {
  return moveLead(session, dx0, dy0).lead ?? undefined;
}

/** The lead to translate `id`'s world pose with under the drag `(dx0, dy0)`:
 *  the move's first root, when `id` measures the drag as the same delta. */
function leadFor(session: MoveSession, id: NodeId, dx0: number, dy0: number): TranslateLead<unknown> | undefined {
  if (session.caught.has(id)) return undefined;
  const m = moveLead(session, dx0, dy0);
  if (!m.lead) return undefined;
  const own = planeDelta(session, id, dx0, dy0);
  return own.dx === m.dx && own.dy === m.dy ? m.lead : undefined;
}

/** The lead for translating `id`'s stored pose: the world lead, carried into
 *  the frame `id` is stored in. */
export function storedLeadFor(session: MoveSession, id: NodeId, dx0: number, dy0: number): TranslateLead<unknown> | undefined {
  const lead = leadFor(session, id, dx0, dy0);
  return lead && leadUnder(session.pc, session.frames.get(id)?.frameWorld ?? null, lead);
}

/** `start`, `id`'s stored pose at press, translated by the world drag `(dx, dy)`: itself in a singular frame. */
function translatedStored(session: MoveSession, id: NodeId, start: unknown, dx: number, dy: number): unknown {
  const l = localDelta(session, id, dx, dy);
  if (l === null) return start;
  return translatePoseViaDescriptor(start, l.dx, l.dy, session.descriptorOf(id), storedLeadFor(session, id, dx, dy));
}

/** `id` when a behavior posed it, else the nearest node holding it that one did. */
function posedHolder(session: MoveSession, id: NodeId, delta: MoveDelta): NodeId | null {
  if (delta.posed.size === 0) return null;
  let at: NodeId | null = id;
  while (at !== null && !delta.posed.has(at)) at = session.scene.get(at)?.parent ?? null;
  return at;
}

/** The translation `delta` gives `id`, in the edited plane: the drag's, and where a behavior posed `id` or a node
 *  holding it, how far that pose stood off the drag besides. */
export function translationOf(session: MoveSession, id: NodeId, delta: MoveDelta): { dx: number; dy: number } {
  const holder = posedHolder(session, id, delta);
  if (holder === null) return delta;
  const at = delta.posed.get(holder)!;
  const d = session.descriptorOf(holder);
  const frameWorld = session.frames.get(holder)?.frameWorld;
  const corner = (stored: unknown) => d.getBounds(frameWorld === undefined ? stored : session.pc.compose(frameWorld, stored));
  const from = corner(translatedStored(session, holder, session.startPoses.get(holder), at.dx, at.dy));
  const to = corner(at.pose);
  const k = planeOf(session.view, session.scene.get(holder)!.layer)?.scale ?? { x: 1, y: 1 };
  return { dx: delta.dx + (to.x - from.x) / k.x, dy: delta.dy + (to.y - from.y) / k.y };
}

/** Where `delta` stores `id` when it is a member of a node a behavior turned or resized: kept in place on that node.
 *  Undefined for any other, which `translationOf` moves. */
export function reshapedStored(session: MoveSession, id: NodeId, start: unknown, delta: MoveDelta): unknown {
  const holder = posedHolder(session, id, delta);
  if (holder === null || holder === id || session.carried.has(id)) return undefined;
  const { pc, view, scene, descriptorOf } = session;
  const worldOf = (at: NodeId, stored: unknown): unknown => {
    const f = session.frames.get(at);
    return f === undefined ? stored : pc.compose(f.frameWorld, stored);
  };
  const seen = (at: NodeId, stored: unknown): unknown =>
    carryPose(descriptorOf(at), worldOf(at, stored), invertPlane(planeOf(view, scene.get(at)!.layer)));
  const at = session.startPoses.get(holder);
  const step = { from: seen(holder, at), to: seen(holder, draggedStoredPose(session, holder, at, delta)), d: descriptorOf(holder) };
  if (!reshapes(step)) return undefined;
  const d = descriptorOf(id);
  const world = carryPose(d, movedAlong(pc, step, seen(id, start), d), planeOf(view, scene.get(id)!.layer));
  const f = session.frames.get(id);
  return f === undefined ? world : pc.decompose(f.frameWorld, world) ?? start;
}

/** The pose `id` stores where `delta` takes it from `start`, its stored pose at press: the one a behavior gave it,
 *  else `start` moved with the node a behavior posed that holds it, else by the drag. Unmoved when its frame is
 *  what moves. */
export function draggedStoredPose(session: MoveSession, id: NodeId, start: unknown, delta: MoveDelta): unknown {
  if (session.carried.has(id)) return start;
  const own = delta.posed.get(id);
  if (own === undefined) {
    const reshaped = reshapedStored(session, id, start, delta);
    if (reshaped !== undefined) return reshaped;
    const { dx, dy } = translationOf(session, id, delta);
    return translatedStored(session, id, start, dx, dy);
  }
  if (own.dx === delta.dx && own.dy === delta.dy) return own.pose;
  const from = localDelta(session, id, own.dx, own.dy);
  const to = localDelta(session, id, delta.dx, delta.dy);
  return from === null || to === null ? own.pose
    : translatePoseViaDescriptor(own.pose, to.dx - from.dx, to.dy - from.dy, session.descriptorOf(id));
}

/** The stored pose the drag shows `id` at and its commit is to keep: undefined for one the drag does not move, and
 *  for one that rides a moving frame as the document has it, whatever else is showing it elsewhere. */
export function shownStored(session: MoveSession, id: NodeId, delta: MoveDelta): unknown {
  if (session.carried.has(id) && !session.caught.has(id)) return undefined;
  const start = session.startPoses.get(id);
  return start === undefined ? undefined : draggedStoredPose(session, id, start, delta);
}

/** The drag `(dx, dy)`, measured in the edited plane, as the drag of `id` in
 *  the world its own layer stores it in. */
export function planeDelta(
  session: MoveSession,
  id: NodeId,
  dx: number,
  dy: number,
): { dx: number; dy: number } {
  const layer = session.scene.get(id)?.layer;
  const ref = layer === undefined ? undefined : session.planeRefs.get(layer);
  if (!ref) return { dx, dy };
  const out = planeOf(session.view, layer!);
  const at = { x: ref.edited.x + dx, y: ref.edited.y + dy };
  const p = out ? toPlane(out, at) : at;
  return { dx: p.x - ref.own.x, dy: p.y - ref.own.y };
}

/** `adapter`, except that every moved id answers with the pose it was shown at
 *  when grabbed — mid-glide or held by an override — which is where the drag
 *  and its preview measure it from. */
export function grabbedPoseAdapter(
  session: MoveSession,
  adapter: PoseAdapter<unknown>,
): PoseAdapter<unknown> {
  return {
    ...adapter,
    getPose: (id) => (session.startPoses.has(id as NodeId)
      ? session.startPoses.get(id as NodeId)
      : adapter.getPose(id)),
  };
}

/** The world pose `delta` takes `id` to, from its pose at press composed up through `adapter`. */
export function draggedWorldPose(
  session: MoveSession,
  adapter: PoseAdapter<unknown>,
  id: NodeId,
  delta: MoveDelta,
): unknown {
  const { pc } = session;
  const start = composeWorldPose(adapter, id as string, pc.compose);
  const holder = posedHolder(session, id, delta);
  if (holder !== null && (holder === id || (session.carried.has(id) && definesFrame(session.scene.get(holder)!)))) {
    const stored = draggedStoredPose(session, holder, session.startPoses.get(holder), delta);
    const frameWorld = session.frames.get(holder)?.frameWorld;
    const posed = frameWorld === undefined ? stored : pc.compose(frameWorld, stored);
    if (holder === id) return posed;
    const inHolder = pc.decompose(composeWorldPose(adapter, holder as string, pc.compose), start);
    if (inHolder !== null) return pc.compose(posed, inHolder);
  }
  const reshaped = reshapedStored(session, id, session.startPoses.get(id), delta);
  if (reshaped !== undefined) {
    const frame = session.frames.get(id);
    return frame === undefined ? reshaped : pc.compose(frame.frameWorld, reshaped);
  }
  const { dx, dy } = translationOf(session, id, delta);
  const own = planeDelta(session, id, dx, dy);
  return translatePoseViaDescriptor(start, own.dx, own.dy, session.descriptorOf(id), leadFor(session, id, dx, dy));
}
