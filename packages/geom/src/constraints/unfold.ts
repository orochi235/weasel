/**
 * A fresh start for a solve that held a constraint only by collapsing a segment: each such segment
 * turned a little, with its length held, so the solve can turn it rather than shrink it.
 */

import { CONSTRAINT_TOLERANCE } from './check';
import { constraintApplies, type ConstraintPoint } from './points';
import type { SolveConstraintsOptions } from './solve';
import { mobilityOf, type Tiers } from './system';
import { segmentSlots, type AnchorPair, type PathConstraint } from './types';

/** Radians each collapsed segment is turned by, alternately one way and the other so two that were parallel no longer are. */
const TURN = 1e-3;

/**
 * Where to start again after a solve of `points` collapsed segments of the constraints at `collapsed`
 * into `out`: the anchors it moves, and a `length` constraint per segment holding its starting length.
 * A segment turns about an end that cannot move, or its midpoint when both can; one with neither end
 * free stays. Null when no segment can turn.
 */
export function turnedCollapsed(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  collapsed: readonly number[],
  out: readonly ConstraintPoint[],
  opts: SolveConstraintsOptions,
  tiers: Tiers,
): { moved: Map<number, { x: number; y: number }>; lengths: PathConstraint[] } | null {
  const skip = new Set(opts.skip ?? []);
  const active = constraints.filter((c, i) => !skip.has(i) && constraintApplies(c, points));
  const pinned = new Set(active.flatMap((c) => (c.kind === 'fixed' ? [c.anchor] : [])));
  const mobility = mobilityOf(points, active, opts, tiers, pinned);
  const free = (i: number) => mobility[2 * i] > 0;
  const len = (p: readonly ConstraintPoint[], [a, b]: AnchorPair) => Math.hypot(p[b].x - p[a].x, p[b].y - p[a].y);
  const seen = new Set<string>();
  const segments = collapsed.flatMap((i) => segmentSlots(constraints[i]).map(({ segment }) => segment)).filter((s) => {
    const key = `${Math.min(...s)},${Math.max(...s)}`;
    if (seen.has(key) || !(free(s[0]) || free(s[1]))) return false;
    seen.add(key);
    return len(points, s) > CONSTRAINT_TOLERANCE && len(out, s) <= CONSTRAINT_TOLERANCE;
  });
  if (segments.length === 0) return null;
  const moved = new Map<number, { x: number; y: number }>();
  const at = (i: number) => moved.get(i) ?? points[i];
  segments.forEach(([a, b], k) => {
    const [p, q] = [at(a), at(b)];
    const pivot = !free(a) ? p : !free(b) ? q : { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const angle = k % 2 === 0 ? TURN : -TURN;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const turn = (r: { x: number; y: number }) => {
      const [u, v] = [r.x - pivot.x, r.y - pivot.y];
      return { x: pivot.x + u * cos - v * sin, y: pivot.y + u * sin + v * cos };
    };
    if (free(a)) moved.set(a, turn(p));
    if (free(b)) moved.set(b, turn(q));
  });
  const lengths = segments.map((segment): PathConstraint => ({ kind: 'length', segment, length: len(points, segment) }));
  return { moved, lengths };
}
