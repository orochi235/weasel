import type { Op } from '@weasel-js/history';
import { createSetPoseOp } from 'core/ops/setPose';
import { sameValue } from 'core/scene/posing/sameValue';
import type { LayoutChild, LayoutDrop } from './types';

/** The labels {@link dropOpsFor} gives its two kinds of op. */
export interface DropOpLabels {
  /** A member's move to its landing. */
  drop: string;
  /** A child that stays, moved to make room. */
  shift: string;
}

/**
 * A drop's pose ops, from the poses a strategy's `reflowPoses` gave it: each
 * child of `children` that `poses` moves, then every member from its origin
 * to its landing, in drag order. A member `poses` leaves out lands where the
 * drag put it. `same` says when a child has not moved; default structural
 * equality.
 */
export function dropOpsFor<TPose>(
  children: ReadonlyArray<LayoutChild<TPose>>,
  drop: LayoutDrop<TPose>,
  poses: ReadonlyMap<string, TPose>,
  labels: DropOpLabels,
  same: (a: TPose, b: TPose) => boolean = sameValue,
): Op[] {
  const ops: Op[] = [];
  for (const c of children) {
    const to = poses.get(c.id);
    if (to !== undefined && !same(c.pose, to)) ops.push(createSetPoseOp<TPose>({ id: c.id, from: c.pose, to, label: labels.shift }));
  }
  for (const m of drop.members) {
    ops.push(createSetPoseOp<TPose>({ id: m.id, from: m.originPose, to: poses.get(m.id) ?? m.pose, label: labels.drop }));
  }
  return ops;
}
