/**
 * Which constraints conflict: not merely the ones a failed solve leaves
 * unsatisfied, but a minimal set that cannot all hold together, found by a
 * deletion filter — drop each member in turn, and keep it out when what is
 * left still fails. Every member of the answer is needed for the conflict:
 * drop any one and the rest can hold. It is minimal by inclusion, not by
 * count, so a conflict of fewer members may exist elsewhere in the group.
 */

import { constraintApplies, type ConstraintPoint } from './points';
import { solveConstraints } from './solve';
import { constraintGroups } from './groups';
import type { PathConstraint } from './types';

/** Options for {@link conflictingConstraints}. */
export interface ConflictingConstraintsOptions {
  /** Radians the frame `horizontal` and `vertical` read is turned from the world's axes. Default 0. */
  axisAngle?: number;
  /** A frame per constraint, by index, over `axisAngle`. */
  axisAngles?: readonly (number | undefined)[];
  /** Where each anchor belongs for a `fixed` constraint. Default: where it is now. */
  reference?: readonly (ConstraintPoint | undefined)[];
}

/**
 * The constraints of `constraints` that conflict over `points`: for every
 * group of them sharing anchors that cannot all hold, a minimal subset that
 * still cannot — drop any member and the rest can hold, the later ones in the
 * list kept in preference to the earlier, so a conflict of fewer members may
 * exist elsewhere in the group — and every constraint that cannot apply at all.
 * Sorted; empty when every constraint can hold at once.
 */
export function conflictingConstraints(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: ConflictingConstraintsOptions = {},
): number[] {
  const all = constraints.map((_, i) => i);
  const applies = all.filter((i) => constraintApplies(constraints[i], points));
  const out = all.filter((i) => !applies.includes(i));
  const holds = (subset: readonly number[]) => {
    const keep = new Set(subset);
    const skip = all.filter((i) => !keep.has(i));
    return solveConstraints(points, constraints, { ...opts, skip }).converged;
  };
  if (holds(applies)) return out;
  for (const group of constraintGroups(constraints, applies)) {
    if (holds(group)) continue;
    // Dropping one member can make another unneeded, since a `coincident` excuses a collapse the
    // rest would otherwise conflict over, so the filter runs again until a pass drops nothing.
    const set = [...group];
    for (let dropped = true; dropped;) {
      dropped = false;
      for (const i of [...set]) {
        if (holds(set.filter((j) => j !== i))) continue;
        set.splice(set.indexOf(i), 1);
        dropped = true;
      }
    }
    for (const i of set) out.push(i);
  }
  return out.sort((a, b) => a - b);
}
