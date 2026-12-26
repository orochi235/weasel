/**
 * A fresh start for constraints on a segment's direction. Where the segment sits exactly the wrong way
 * round — level for a `vertical`, parallel for a `perpendicular` — turning it does not change the miss to
 * first order, so a solve can only shrink it. Turned a little beforehand, it can turn the rest of the way.
 */

import { CONSTRAINT_TOLERANCE } from './check';
import { constraintApplies, type ConstraintPoint } from './points';
import { projectionKey, projectPoint, unprojectDelta, type ConstraintProjections } from './projection';
import { frameAt } from './residuals';
import type { SolveConstraintsOptions } from './solve';
import { mobilityOf, type Tiers } from './system';
import { segmentSlots, type AnchorPair, type PathConstraint } from './types';

type Place = { x: number; y: number };

/** Radians the first segment is turned by. Each after it turns further, and the other way, so no two still lie as they did. */
const TURN = 1e-3;

/** The sine of the angle under which a direction counts as exactly the wrong way round. */
const ALIGNED = 1e-3;

/** A segment, as a constraint reads it. */
interface ReadSegment {
  segment: AnchorPair;
  maps: ConstraintProjections;
}

/** `points`' anchors `[a, b]` as `s` reads them. */
const endsOf = ({ segment, maps }: ReadSegment, at: (i: number) => Place): [Place, Place] =>
  [projectPoint(maps[0], at(segment[0])), projectPoint(maps[1], at(segment[1]))];

const vectorOf = (s: ReadSegment, at: (i: number) => Place): Place => {
  const [p, q] = endsOf(s, at);
  return { x: q.x - p.x, y: q.y - p.y };
};

const lengthOf = (s: ReadSegment, at: (i: number) => Place) => { const v = vectorOf(s, at); return Math.hypot(v.x, v.y); };

/** Whether `c`'s segments, along `[u, v]`, sit at the angle where turning them does not change its miss to first order. */
function wrongWayRound(c: PathConstraint, [u, v]: readonly Place[], axisAngle: number): boolean {
  if (!u) return false;
  const { cos, sin } = frameAt(axisAngle);
  const size = Math.hypot(u.x, u.y);
  switch (c.kind) {
    case 'horizontal': return Math.abs(u.x * cos + u.y * sin) <= ALIGNED * size;
    case 'vertical': return Math.abs(u.y * cos - u.x * sin) <= ALIGNED * size;
    case 'parallel': return Math.abs(u.x * v.x + u.y * v.y) <= ALIGNED * size * Math.hypot(v.x, v.y);
    case 'perpendicular': return Math.abs(u.x * v.y - u.y * v.x) <= ALIGNED * size * Math.hypot(v.x, v.y);
    default: return false;
  }
}

/** Where to start again: the anchors it moves, and a `length` per turned segment holding what it started with. */
export interface TurnedStart {
  moved: Map<number, Place>;
  lengths: PathConstraint[];
  /** The maps each of `lengths` is read through. */
  projections: ConstraintProjections[];
}

/**
 * A start for another solve of the constraints at `group`, given that one from `points` ended at `out`
 * with some of them failing: every segment that started the wrong way round, or ended collapsed, turned
 * a little. A segment turns about an end that cannot move, or its midpoint when both can; one with
 * neither end free stays. Null when no segment turns.
 */
export function turnedStart(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  group: readonly number[],
  out: readonly ConstraintPoint[],
  opts: SolveConstraintsOptions,
  tiers: Tiers,
): TurnedStart | null {
  const active = group.map((i) => constraints[i]).filter((c) => constraintApplies(c, points));
  const pinned = new Set(active.flatMap((c) => (c.kind === 'fixed' ? [c.anchor] : [])));
  const start = (i: number): Place => points[i];
  const seen = new Set<string>();
  const wrong = group.flatMap((i) => {
    const c = constraints[i];
    const segments = segmentSlots(c).map(({ segment, slot }): ReadSegment =>
      ({ segment, maps: [opts.projections?.[i]?.[slot], opts.projections?.[i]?.[slot + 1]] }));
    if (segments.some((s) => lengthOf(s, start) <= CONSTRAINT_TOLERANCE)) return [];
    const turned = wrongWayRound(c, segments.map((s) => vectorOf(s, start)), opts.axisAngles?.[i] ?? opts.axisAngle ?? 0);
    return segments.filter((s) => turned || lengthOf(s, (a) => out[a]) <= CONSTRAINT_TOLERANCE);
  });
  if (wrong.length === 0) return null;
  const mobility = mobilityOf(points, active, opts, tiers, pinned);
  const free = (i: number) => mobility[2 * i] > 0;
  const turning = wrong.filter(({ segment, maps }) => {
    const key = segment.map((a, k) => `${a}|${projectionKey(maps[k])}`).sort().join(' ');
    if (seen.has(key) || !segment.some(free)) return false;
    seen.add(key);
    return true;
  });
  if (turning.length === 0) return null;
  const moved = new Map<number, Place>();
  const at = (i: number) => moved.get(i) ?? points[i];
  turning.forEach((s, k) => {
    const [a, b] = s.segment;
    const [p, q] = endsOf(s, at);
    const pivot = !free(a) ? p : !free(b) ? q : { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const angle = (k % 2 === 0 ? 1 : -1) * (k + 1) * TURN;
    const [cos, sin] = [Math.cos(angle) - 1, Math.sin(angle)];
    // The turn moves an end within the segment's frame, and its map carries that back to the world.
    const turn = (i: number, r: Place, map: ConstraintProjections[number]) => {
      const [u, v] = [r.x - pivot.x, r.y - pivot.y];
      const w = at(i);
      moved.set(i, { x: w.x + unprojectDelta(map, 0, u * cos - v * sin), y: w.y + unprojectDelta(map, 1, u * sin + v * cos) });
    };
    if (free(a)) turn(a, p, s.maps[0]);
    if (free(b)) turn(b, q, s.maps[1]);
  });
  return {
    moved,
    lengths: turning.map((s) => ({ kind: 'length', segment: s.segment, length: lengthOf(s, start) })),
    projections: turning.map((s) => s.maps),
  };
}
