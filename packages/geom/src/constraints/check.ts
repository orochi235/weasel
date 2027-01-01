/**
 * Whether constraints hold for a set of points, and whether a solve made them
 * hold only by collapsing what they measure.
 */

import { constraintApplies, pack, type ConstraintPoint } from './points';
import { nearestWithinRounding } from './onPathRounding';
import { meetings, type NamedAnchor } from './meetings';
import { projectPoint, scaleAlong, type ConstraintProjections } from './projection';
import { frameAt, isDegenerateAngle, nearestParam, residualRows, writeResiduals, type ResidualSpace } from './residuals';
import { fixedReferenceSlot, referenceSlots } from './referenceSlots';
import { addStoredDerivative, lengthRounding, movedTogether, storedRounding } from './rounding';
import { segmentSlots, type PathConstraint } from './types';

/** The residual, in the path's units, under which a constraint counts as holding. */
export const CONSTRAINT_TOLERANCE = 1e-3;

/** The length of the residual `r` holds in `rows` rows from `at`: one constraint's miss as a distance, however many rows it takes. */
export function residualSize(r: ArrayLike<number>, at: number, rows: number): number {
  return rows === 1 ? Math.abs(r[at]) : Math.hypot(r[at], r[at + 1]);
}

function withinRounding(residual: ArrayLike<number>, slack: ArrayLike<number>, rows: number, tolerance: number): boolean {
  const excess = (k: number) => Math.max(0, Math.abs(residual[k]) - slack[k]);
  return (rows === 1 ? excess(0) : Math.hypot(excess(0), excess(1))) <= tolerance;
}

/** The length of `p`'s handle `h` as `map` reads it. */
const handleLength = (p: ConstraintPoint, h: { x: number; y: number } | undefined, map?: ConstraintProjections[number]) => {
  if (!h) return 0;
  return Math.hypot((h.x - p.x) * scaleAlong(map, 0), (h.y - p.y) * scaleAlong(map, 1));
};

/**
 * Constraints the solve satisfied only by shrinking what they measure to a
 * point — horizontal and vertical on one segment both hold once its ends
 * meet, an `onPath` once its segment's ends and handles all meet, and a
 * tangent once a handle has no length. That is a conflict, not a solution.
 * A pair the solve means to join, through any chain of `coincident` or
 * zero-`length` constraints it took, is exempt.
 */
export function collapsedBy(
  from: readonly ConstraintPoint[],
  to: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  skipped: ReadonlySet<number>,
  projections?: UnsatisfiedConstraintsOptions['projections'],
): number[] {
  const takes = (c: PathConstraint, i: number) => !skipped.has(i) && constraintApplies(c, from);
  const named = (anchor: number, i: number, slot: number): NamedAnchor => [anchor, projections?.[i]?.[slot]];
  const meet = meetings(constraints.flatMap((c, i) => {
    if (!takes(c, i)) return [];
    const pair = c.kind === 'coincident' ? c.anchors : c.kind === 'length' && c.length <= CONSTRAINT_TOLERANCE ? c.segment : null;
    return pair ? [[named(pair[0], i, 0), named(pair[1], i, 1)] as const] : [];
  }), CONSTRAINT_TOLERANCE);
  const shrank = (was: number, now: number) => was > CONSTRAINT_TOLERANCE && now <= CONSTRAINT_TOLERANCE;
  const out: number[] = [];
  constraints.forEach((c, i) => {
    if (!takes(c, i)) return;
    if (c.kind === 'tangent') {
      const [a, b] = [from[c.anchor], to[c.anchor]];
      const map = projections?.[i]?.[0];
      const incoming = handleLength(a, a.inHandle, map);
      const outgoing = handleLength(a, a.outHandle, map);
      if (!isDegenerateAngle(Math.sqrt(incoming * outgoing)) &&
        (shrank(incoming, handleLength(b, b.inHandle, map)) || shrank(outgoing, handleLength(b, b.outHandle, map)))) out.push(i);
      return;
    }
    const maps = projections?.[i];
    // An `onPath` measures the drawn segment, which keeps extent while a handle does, even once its ends meet.
    const extent = (points: readonly ConstraintPoint[], [a, b]: readonly [number, number], slot: number) => {
      const start = projectPoint(maps?.[slot], points[a]);
      const { outHandle } = points[a];
      const reach = [projectPoint(maps?.[slot + 1], points[b])];
      if (c.kind === 'onPath' && outHandle) reach.push(projectPoint(maps?.[slot], outHandle));
      if (c.kind === 'onPath' && points[b].inHandle) reach.push(projectPoint(maps?.[slot + 1], points[b].inHandle));
      return Math.max(...reach.map((q) => Math.hypot(q.x - start.x, q.y - start.y)));
    };
    const slots = segmentSlots(c);
    if (c.kind === 'parallel' || c.kind === 'perpendicular') {
      const [a, b] = slots;
      if (isDegenerateAngle(Math.sqrt(extent(from, a.segment, a.slot) * extent(from, b.segment, b.slot)))) return;
    }
    const collapsed = slots.some(({ segment, slot }) =>
      !meet(named(segment[0], i, slot), named(segment[1], i, slot + 1)) && shrank(extent(from, segment, slot), extent(to, segment, slot)));
    if (collapsed) out.push(i);
  });
  return out;
}

/** Options for {@link unsatisfiedConstraints}. */
export interface UnsatisfiedConstraintsOptions {
  axisAngle?: number;
  /** A frame per constraint, by index, over `axisAngle`. */
  axisAngles?: readonly (number | undefined)[];
  /**
   * For links made in a shared reference view: per constraint, by index, a map for each anchor it names, in
   * the order `constraintAnchors` lists them. Everything but `fixed` is then measured in that view.
   */
  projections?: readonly (ConstraintProjections | undefined)[];
  /** Where a `fixed` anchor belongs. Absent, a `fixed` constraint always holds. */
  reference?: readonly (ConstraintPoint | undefined)[];
  /** Default {@link CONSTRAINT_TOLERANCE}. */
  tolerance?: number;
  /**
   * Whether the points were stored as float32, as a path's are: each residual is then also allowed the
   * rounding that storing its coordinates can put into it, which passes the tolerance far from the origin.
   */
  float32?: boolean;
  /**
   * Where each anchor's stored coordinates are measured from: its path's `origin`. With `float32`, the
   * rounding is sized from the offset stored rather than the coordinate it decodes to. Absent, `(0, 0)`.
   */
  storedFrom?: readonly ({ x: number; y: number } | undefined)[];
  /**
   * The same for each anchor's `reference`, where the points are an edit of a stored path. A constraint whose
   * anchors share one translation from their references and whose measured handles keep their offsets
   * can carry forward the residual that already held at the reference.
   */
  referenceFrom?: readonly ({ x: number; y: number } | undefined)[];
}

/**
 * Indices of the constraints that do not hold for `points`: a residual past
 * the tolerance, an anchor index the points do not have, or a tangent on an
 * anchor missing a handle.
 */
export function unsatisfiedConstraints(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: UnsatisfiedConstraintsOptions = {},
): number[] {
  const { tolerance = CONSTRAINT_TOLERANCE, reference } = opts;
  const spaceOf = (i: number) => ({ frame: frameAt(opts.axisAngles?.[i] ?? opts.axisAngle), count: points.length, maps: opts.projections?.[i] });
  const rounding = opts.float32 ? storedRounding(points, opts.storedFrom) : undefined;
  const measure = residualMeasurement(points, rounding);
  const together = opts.float32 && opts.referenceFrom ? movedTogether(points, opts) : undefined;
  const oldPoints = together ? points.map((p, i) => reference?.[i] ?? p) : undefined;
  const oldMeasure = oldPoints && residualMeasurement(oldPoints, storedRounding(oldPoints, opts.referenceFrom));
  const out: number[] = [];
  constraints.forEach((c, i) => {
    if (!constraintApplies(c, points)) {
      out.push(i);
      return;
    }
    if (c.kind === 'fixed') {
      const at = reference?.[fixedReferenceSlot(c)];
      const p = points[c.anchor];
      if (at && !withinRounding([at.x - p.x, at.y - p.y],
        [rounding?.(2 * c.anchor) ?? 0, rounding?.(2 * c.anchor + 1) ?? 0], 2, tolerance)) out.push(i);
      return;
    }
    const space = spaceOf(i);
    const { r, slack } = measure.at(c, space);
    const rows = residualRows(c);
    if (withinRounding(r, slack, rows, tolerance)) return;
    if (rounding && c.kind === 'onPath') {
      const best = measure.closest(c, space);
      if (withinRounding(best.r, best.slack, rows, tolerance)) return;
    }
    if (oldPoints && oldMeasure && together?.(c, space.maps)) {
      const slots = referenceSlots(c);
      const priorPoints = slots ? oldPoints.map((p, a) => oldPoints[slots.byAnchor.get(a) ?? a] ?? p) : oldPoints;
      if (!constraintApplies(c, priorPoints)) { out.push(i); return; }
      const priorOrigins = slots && priorPoints.map((_, a) => opts.referenceFrom?.[slots.byAnchor.get(a) ?? a]);
      const priorMeasure = priorOrigins ? residualMeasurement(priorPoints, storedRounding(priorPoints, priorOrigins)) : oldMeasure;
      const old = priorMeasure.at(c, space);
      const prior = c.kind === 'onPath' && !withinRounding(old.r, old.slack, rows, tolerance)
        ? priorMeasure.closest(c, space) : old;
      if (withinRounding(prior.r, prior.slack, rows, tolerance)) {
        const current = c.kind === 'onPath' ? measure.at(c, space, prior.t) : { r, slack };
        if (withinRounding(current.r.map((value, k) => value - prior.r[k]), current.slack, rows, tolerance)) return;
      }
    }
    out.push(i);
  });
  return out;
}

export function constraintRoundingAt(
  points: readonly ConstraintPoint[], constraints: readonly PathConstraint[],
  indices: readonly number[], opts: UnsatisfiedConstraintsOptions,
): ReadonlyMap<number, Float64Array> {
  if (!opts.float32) return new Map();
  const measure = residualMeasurement(points, storedRounding(points, opts.storedFrom));
  return new Map(indices.flatMap((i) => {
    const c = constraints[i];
    if (c.kind === 'fixed' || !constraintApplies(c, points)) return [];
    const frame = frameAt(opts.axisAngles?.[i] ?? opts.axisAngle);
    const { slack } = measure.at(c, { frame, count: points.length, maps: opts.projections?.[i] });
    return [[i, slack.slice()]];
  }));
}

function residualMeasurement(points: readonly ConstraintPoint[], rounding?: (v: number) => number) {
  const packed = pack(points);
  const x = new Float64Array(packed.length + 1);
  x.set(packed);
  const param = packed.length;
  const r = new Float64Array(2);
  const slack = new Float64Array(2);
  const byCoordinate = [new Map<number, number>(), new Map<number, number>()];
  const at = (c: PathConstraint, space: ResidualSpace, t?: number) => {
    if (c.kind === 'onPath') x[param] = t ?? nearestParam(c, x, points.length, space.maps);
    slack.fill(0);
    for (const row of byCoordinate) row.clear();
    writeResiduals(c, x, space, r, 0, rounding && ((k, v, d) => {
      if (v < param) addStoredDerivative(points, byCoordinate[k], v, d);
    }), param);
    if (rounding) byCoordinate.forEach((row, k) => { for (const [v, d] of row) slack[k] += Math.abs(d) * rounding(v); });
    if (rounding && (c.kind === 'length' || c.kind === 'equalLength')) {
      slack[0] = lengthRounding(c, points, space.maps, rounding, r[0], slack[0]);
    }
    return { r, slack, t: x[param] };
  };
  return {
    at,
    closest: (c: PathConstraint & { kind: 'onPath' }, space: ResidualSpace) =>
      at(c, space, rounding && nearestWithinRounding(points, c, x, space, rounding)),
  };
}
