import type { NodeId } from '@weasel-js/core';
import { leadUnder, translatePoseViaDescriptor, type TranslateLead, planeOf } from '@weasel-js/core';
import { toPlane, composeWorldPose, type PoseAdapter } from '@weasel-js/core/engine';
import type { MoveSession } from './session';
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

/** The pose `id` stores once dragged by `(dx, dy)` from `start`, its stored
 *  pose at press. Unmoved when its frame is what moves. */
export function draggedStoredPose(session: MoveSession, id: NodeId, start: unknown, dx: number, dy: number): unknown {
  if (session.carried.has(id)) return start;
  const l = localDelta(session, id, dx, dy);
  if (l === null) return start;
  return translatePoseViaDescriptor(start, l.dx, l.dy, session.descriptorOf(id), storedLeadFor(session, id, dx, dy));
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

/** The world pose `id` was dragged to: its pose at press composed up through
 *  `adapter`, moved by the drag as its own layer's plane measures it. */
export function draggedWorldPose(
  session: MoveSession,
  adapter: PoseAdapter<unknown>,
  id: NodeId,
  delta: { dx: number; dy: number },
): unknown {
  const start = composeWorldPose(adapter, id as string, session.pc.compose);
  const own = planeDelta(session, id, delta.dx, delta.dy);
  return translatePoseViaDescriptor(
    start, own.dx, own.dy, session.descriptorOf(id), leadFor(session, id, delta.dx, delta.dy),
  );
}
