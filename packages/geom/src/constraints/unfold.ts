/**
 * Fresh starts for a group of constraints a solve left failing at a stationary point: one where no step
 * makes things better, though the constraints do not hold. A first-order solve stops there whatever the
 * constraint kinds — a segment exactly the wrong way round, an anchor whose readings pull it equally both
 * ways, a curve parameter where the curve stops — so the starts are made from what the solve did, not
 * from a list of cases. {@link turnedStart} turns the group's segments a little, so a direction that did
 * not change the miss to first order now does; {@link displacedStart} moves its free anchors and curve
 * parameters a little off where the solve ended.
 */

import { CONSTRAINT_TOLERANCE } from './check';
import { constraintApplies, pack, type ConstraintPoint } from './points';
import { projectionKey, projectPoint, scaleAlong, unprojectDelta, type ConstraintProjections } from './projection';
import { handleAt, nearestParam } from './residuals';
import type { SolveConstraintsOptions } from './solve';
import { mobilityOf, type Tiers } from './system';
import { constraintAnchors, segmentSlots, type AnchorPair, type PathConstraint } from './types';

type Place = { x: number; y: number };

/** Radians the first segment is turned by. Each after it turns further, and the other way, so no two still lie as they did. */
const TURN = 1e-3;

/** How far, against the group's extent, {@link displacedStart} moves each free anchor. */
const DISPLACE = 1e-3;

/** The golden angle: successive anchors displaced along it never line up. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** A segment, as a constraint reads it. */
interface ReadSegment {
  segment: AnchorPair;
  maps: ConstraintProjections;
  /** Where its ends are taken from: where the solve started, or where it ended for one that started with no length. */
  base: (i: number) => Place;
}

/** `points`' anchors `[a, b]` as `s` reads them. */
const endsOf = ({ segment, maps }: ReadSegment, at: (i: number) => Place): [Place, Place] =>
  [projectPoint(maps[0], at(segment[0])), projectPoint(maps[1], at(segment[1]))];

const lengthOf = (s: ReadSegment, at: (i: number) => Place) => {
  const [p, q] = endsOf(s, at);
  return Math.hypot(q.x - p.x, q.y - p.y);
};

/** Where to start again: the anchors it moves, and a `length` per turned segment holding what it started with. */
export interface TurnedStart {
  moved: Map<number, Place>;
  lengths: PathConstraint[];
  /** The maps each of `lengths` is read through. */
  projections: ConstraintProjections[];
}

/**
 * A start for another solve of the constraints at `group`, given that one from `points` ended at `out`
 * with some of them failing at a stationary point: every segment they measure turned a little, from where
 * it started, or from where the solve left it when it started with no length and so had no direction to
 * turn. A segment turns about an end that cannot move, or its midpoint when both can; one with neither end
 * free stays. Null when no segment turns.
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
  const started = (i: number): Place => points[i];
  const ended = (i: number): Place => out[i];
  const seen = new Set<string>();
  const wrong = group.flatMap((i) => segmentSlots(constraints[i]).map(({ segment, slot }): ReadSegment => {
    const maps: ConstraintProjections = [opts.projections?.[i]?.[slot], opts.projections?.[i]?.[slot + 1]];
    const collapsed = lengthOf({ segment, maps, base: started }, started) <= CONSTRAINT_TOLERANCE;
    return { segment, maps, base: collapsed ? ended : started };
  }));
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
  turning.forEach((s, k) => {
    const [a, b] = s.segment;
    const at = (i: number) => moved.get(i) ?? s.base(i);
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
    lengths: turning.map((s) => ({ kind: 'length', segment: s.segment, length: lengthOf(s, s.base) })),
    projections: turning.map((s) => s.maps),
  };
}

/** A start from where a solve ended: anchors it moves, and the parameter each `onPath` starts at, by constraint index. */
export interface DisplacedStart {
  moved: Map<number, Place>;
  params: Map<number, number>;
  offsets: Map<number, number>;
}

/**
 * A start for another solve of the constraints at `group`, given that one from `points` ended at `out` with
 * some of them failing at a stationary point: each anchor of the group that can move, moved off where it
 * ended by a small step in a direction of its own, and each `onPath` started from another parameter along its
 * segment, on the other side of its middle from where it ended. Null when nothing can move.
 */
export function displacedStart(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  group: readonly number[],
  out: readonly ConstraintPoint[],
  opts: SolveConstraintsOptions,
  tiers: Tiers,
): DisplacedStart | null {
  const active = group.map((i) => constraints[i]).filter((c) => constraintApplies(c, points));
  const pinned = new Set(active.flatMap((c) => (c.kind === 'fixed' ? [c.anchor] : [])));
  const mobility = mobilityOf(points, active, opts, tiers, pinned);
  const anchors = [...new Set(active.flatMap((c) => (c.kind === 'fixed' ? [] : constraintAnchors(c))))];
  const free = anchors.filter((i) => mobility[2 * i] > 0 || mobility[2 * i + 1] > 0);
  const onPaths = group.filter((i) => constraints[i].kind === 'onPath' && constraintApplies(constraints[i], points));
  const offsets = reversedOffsets(points, constraints, group, out, opts, mobility);
  if (free.length === 0 && onPaths.length === 0 && offsets.size === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const i of anchors) {
    const { x, y } = out[i];
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const extent = Math.max(1, Math.hypot(maxX - minX, maxY - minY));
  const moved = new Map<number, Place>();
  free.forEach((i, k) => {
    const angle = (k + 1) * GOLDEN;
    moved.set(i, { x: out[i].x + DISPLACE * extent * Math.cos(angle), y: out[i].y + DISPLACE * extent * Math.sin(angle) });
  });
  const x = pack(out);
  const params = new Map(onPaths.map((i) => {
    const c = constraints[i] as PathConstraint & { kind: 'onPath' };
    const t = nearestParam(c, x, out.length, opts.projections?.[i]);
    return [i, t < 0.5 ? 1 - GOLDEN_SECTION : GOLDEN_SECTION] as const;
  }));
  return { moved, params, offsets };
}

/** The smaller golden section of the unit interval: a parameter far from both ends and the middle. */
const GOLDEN_SECTION = (3 - Math.sqrt(5)) / 2;


function reversedOffsets(
  points: readonly ConstraintPoint[], constraints: readonly PathConstraint[], group: readonly number[],
  out: readonly ConstraintPoint[], opts: SolveConstraintsOptions, mobility: Float64Array,
): Map<number, number> {
  const offsets = new Map<number, number>();
  const initial = pack(points);
  const end = pack(out);
  for (const i of group) {
    const c = constraints[i];
    if (c.kind !== 'tangent') continue;
    const map = opts.projections?.[i]?.[0];
    const x = scaleAlong(map, 0), y = scaleAlong(map, 1);
    if ((x === 0) === (y === 0)) continue;
    const k = x === 0 ? 1 : 0;
    const scale = k === 0 ? x : y;
    const inn = handleAt(points.length, c.anchor) + k;
    const outer = inn + 2;
    if (offsets.has(inn) || offsets.has(outer)) continue;
    const reverse = mobility[inn] > mobility[outer] ? inn : outer;
    if (mobility[reverse] === 0) continue;
    const startAt = (v: number) => mobility[v] > 0 && Math.abs(scale * end[v]) <= CONSTRAINT_TOLERANCE ? initial[v] : end[v];
    const a = startAt(inn);
    const b = startAt(outer);
    if (a * b <= 0) continue;
    offsets.set(inn, reverse === inn ? -a : a);
    offsets.set(outer, reverse === outer ? -b : b);
  }
  return offsets;
}
