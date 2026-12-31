import type { ArrangeArgs } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { departedPoses } from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import { shownStored } from '../delta';
import { afterOps, riderOps } from '../riders';
import type { MoveDelta, MoveSession } from '../session';

/** The ops bringing along what sits under each node a drop's `ops` write ({@link riderOps}). */
export function movedRiders(session: MoveSession, ops: readonly Op[], delta: MoveDelta): Op[] | null {
  return riderOps({
    scene: session.scene,
    descriptorOf: session.descriptorOf,
    shown: (id) => shownStored(session, id, delta),
    view: session.view,
    label: session.lifecycle.label,
  }, ops);
}

/** Whether `op` arranges what a drop left behind: it was worked out over every other write of the drop, riders
 *  included, so it lands after them. */
export const isDeparture = (op: Op): boolean => op.name === 'arrange' && (op.args as ArrangeArgs).arranged !== undefined;

/** A drop's `ops`, then the one op writing what the layouts of the containers they take children out of do about it,
 *  whoever declares them. `dest`, where there is one, arranges its own children. `null` when what a node carries would
 *  land in a singular frame. */
export function withDeparture(session: MoveSession, ops: Op[], delta: MoveDelta, dest: NodeId | null): Op[] | null {
  const { scene, layout, descriptorOf } = session;
  const layoutOf = (id: NodeId) => (id === dest ? null : layout?.getLayout(id) ?? null);
  const leaving = new Map<NodeId, NodeId[]>();
  for (const [id, to] of afterOps(scene, ops).parents) {
    const from = scene.get(id)?.parent ?? null;
    if (from === null || from === to || layoutOf(from) === null) continue;
    leaving.set(from, [...leaving.get(from) ?? [], id]);
  }
  if (leaving.size === 0) return ops;
  const riders = movedRiders(session, ops, delta);
  if (riders === null) return null;
  const { written, parents } = afterOps(scene, [...ops, ...riders]);
  const { poses, arranged } = departedPoses(scene, leaving, layoutOf, descriptorOf, { poses: written, parents });
  const placed = [...poses].map(([id, to]) => ({ id, from: scene.get(id)!.pose, to }));
  return [...ops, coreOps.arrange({ placed, arranged })];
}
