import type { Op } from '@weasel-js/history';
import type { NodeId } from '@weasel-js/routing';
import { sameValue, translateNodeOps } from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import { holderOf } from '@weasel-js/select';
import { draggedStoredPose, localDelta, reshapedStored, storedLeadFor, translationOf } from './delta';
import type { MoveDelta, MoveSession } from './session';

/** The default commit: one transform op per id for where `delta` takes it, plus the data-held
 *  geometry op when the `geometryProjection` seam is wired. */
export function translateOps(session: MoveSession, ids: Iterable<NodeId>, delta: MoveDelta): Op[] {
  const { scene, startPoses, carried } = session;
  const posed: Op[] = [];
  const translated: NodeId[] = [];
  for (const id of ids) {
    const node = scene.get(id);
    // A derived pose is never written over the authored one: what a behavior gave it moves that by as much.
    if (!node || node.derivePose !== undefined || carried.has(id)
      || (!delta.posed.has(id) && reshapedStored(session, id, startPoses.get(id), delta) === undefined)) {
      translated.push(id);
      continue;
    }
    const to = draggedStoredPose(session, id, startPoses.get(id), delta);
    if (!sameValue(node.pose, to)) posed.push(coreOps.setPose<unknown>({ id: id as string, from: node.pose, to, label: session.lifecycle.label }));
  }
  return [...posed, ...translateNodeOps(
    scene,
    translated,
    (id) => {
      if (!startPoses.has(id)) return null;
      const c = session.caught.get(id);
      // A moving frame carries the drag; a catch mid-glide is the node's own.
      if (carried.has(id)) return c ?? null;
      const { dx, dy } = translationOf(session, id, delta);
      const l = localDelta(session, id, dx, dy);
      if (l === null) return c ?? null;
      if (c) return { dx: l.dx + c.dx, dy: l.dy + c.dy };
      const lead = storedLeadFor(session, id, dx, dy);
      return lead ? { ...l, lead } : l;
    },
    session.descriptorOf,
    session.geometryProjection,
    session.lifecycle.label,
  )];
}

/** The default commit for the dragged roots among `roots` and the
 *  descendants that follow them, dragged ones included. Anything else in `roots` is ignored. */
export function rootTranslateOps(session: MoveSession, roots: Iterable<string>, delta: MoveDelta): Op[] {
  return translateOps(session, followingIds(session, roots), delta);
}

/** The dragged roots among `roots` and the descendants that follow them. */
export function followingIds(session: MoveSession, roots: Iterable<string>): NodeId[] {
  const requested = new Set<string>(roots);
  const wanted = new Set<string>(session.ids.filter((id) => requested.has(id)));
  const parentOf = (id: string): string | null => session.scene.get(id as NodeId)?.parent ?? null;
  const others = new Set<NodeId>(session.ids.filter((id) => holderOf(wanted, id, parentOf) === null));
  return unreleasedIds(session, others);
}

/** Selected roots no source layout claimed on release, plus the descendants
 *  that follow them — the part of the selection the translate commit owns. */
function unreleasedIds(session: MoveSession, released: Set<NodeId>): NodeId[] {
  const selected = new Set<NodeId>(session.ids);
  /** Whether a released root holds `id`, through no selected id that was not released. */
  const claimed = (id: NodeId): boolean => {
    for (let cur = session.scene.get(id)?.parent ?? null; cur; cur = session.scene.get(cur)?.parent ?? null) {
      if (released.has(cur)) return true;
      if (selected.has(cur)) return false;
    }
    return false;
  };
  return [...session.ids.filter((id) => !released.has(id)), ...session.cascadeIds].filter((id) => !claimed(id));
}
