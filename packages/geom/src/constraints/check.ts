/**
 * Whether constraints hold for a set of points, and whether a solve made them
 * hold only by collapsing what they measure.
 */

import { constraintApplies, FLOAT32_EPSILON, pack, type ConstraintPoint } from './points';
import { frameAt, nearestParam, residualRows, writeResiduals, type ConstraintProjection } from './residuals';
import { constraintSegments, type AnchorPair, type PathConstraint } from './types';

/** The residual, in the path's units, under which a constraint counts as holding. */
export const CONSTRAINT_TOLERANCE = 1e-3;

/** The length of the residual `r` holds in `rows` rows from `at`: one constraint's miss as a distance, however many rows it takes. */
export function residualSize(r: ArrayLike<number>, at: number, rows: number): number {
  return rows === 1 ? Math.abs(r[at]) : Math.hypot(r[at], r[at + 1]);
}

const handleLength = (p: ConstraintPoint, h: { x: number; y: number } | undefined) =>
  (h ? Math.hypot(h.x - p.x, h.y - p.y) : 0);

/** For each anchor, a representative shared by every anchor `pairs` join to it, directly or through others. */
function joinedBy(pairs: readonly AnchorPair[]): (a: number) => number {
  const parent = new Map<number, number>();
  const find = (a: number): number => {
    let r = a;
    for (let p = parent.get(r); p !== undefined && p !== r; p = parent.get(r)) r = p;
    for (let at = a; at !== r;) {
      const next = parent.get(at) ?? r;
      parent.set(at, r);
      at = next;
    }
    return r;
  };
  for (const [a, b] of pairs) {
    const [ra, rb] = [find(a), find(b)];
    if (ra !== rb) parent.set(ra, rb);
  }
  return find;
}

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
  const root = joinedBy(constraints.flatMap((c, i) => {
    if (!takes(c, i)) return [];
    if (c.kind === 'coincident') return projections?.[i] ? [] : [c.anchors];
    return c.kind === 'length' && c.length <= CONSTRAINT_TOLERANCE ? [c.segment] : [];
  }));
  const joined = ([a, b]: AnchorPair) => root(a) === root(b);
  const len = (p: readonly ConstraintPoint[], [a, b]: AnchorPair) => Math.hypot(p[b].x - p[a].x, p[b].y - p[a].y);
  // An `onPath` measures the drawn segment, which keeps extent while a handle does, even once its ends meet.
  const curveExtent = (p: readonly ConstraintPoint[], [a, b]: AnchorPair) => {
    const start = p[a];
    return Math.max(...[start.outHandle, p[b].inHandle, p[b]].map((q) => (q ? Math.hypot(q.x - start.x, q.y - start.y) : 0)));
  };
  const shrank = (was: number, now: number) => was > CONSTRAINT_TOLERANCE && now <= CONSTRAINT_TOLERANCE;
  const out: number[] = [];
  constraints.forEach((c, i) => {
    if (!takes(c, i)) return;
    if (c.kind === 'tangent') {
      const [a, b] = [from[c.anchor], to[c.anchor]];
      if (shrank(handleLength(a, a.inHandle), handleLength(b, b.inHandle))
        || shrank(handleLength(a, a.outHandle), handleLength(b, b.outHandle))) out.push(i);
      return;
    }
    const extent = c.kind === 'onPath' ? curveExtent : len;
    if (constraintSegments(c).some((s) => !joined(s) && shrank(extent(from, s), extent(to, s)))) out.push(i);
  });
  return out;
}

/** Options for {@link unsatisfiedConstraints}. */
export interface UnsatisfiedConstraintsOptions {
  axisAngle?: number;
  /** A frame per constraint, by index, over `axisAngle`. */
  axisAngles?: readonly (number | undefined)[];
  /** Optional maps by constraint and then by anchor, for links made in a shared reference view. */
  projections?: readonly (ReadonlyMap<number, ConstraintProjection> | undefined)[];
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
  const spaceOf = (i: number) => ({ frame: frameAt(opts.axisAngles?.[i] ?? opts.axisAngle), count: points.length, projection: opts.projections?.[i] });
  const packed = pack(points);
  // One slot past the points for an `onPath` parameter, set to the nearest point's each time.
  const x = new Float64Array(packed.length + 1);
  x.set(packed);
  const param = packed.length;
  const r = new Float64Array(2);
  const slack = new Float64Array(2);
  const n = points.length;
  // How far storing coordinate `v` as a float32 can move it: a handle's offset rounds with its anchor.
  const from = (anchor: number) => {
    const o = opts.storedFrom?.[anchor >> 1];
    return o ? (anchor % 2 === 0 ? o.x : o.y) : 0;
  };
  const magnitude = (v: number) => {
    if (v < 2 * n) return Math.abs(x[v] - from(v));
    const anchor = 2 * Math.floor((v - 2 * n) / 4) + (v % 2);
    return Math.abs(x[anchor] - from(anchor)) + Math.abs(x[anchor] + x[v] - from(anchor));
  };
  const rounding = opts.float32 && param > 0
    ? (k: number, v: number, d: number) => { if (v < param) slack[k] += Math.abs(d) * magnitude(v) * FLOAT32_EPSILON / 2; }
    : undefined;
  const out: number[] = [];
  constraints.forEach((c, i) => {
    if (!constraintApplies(c, points)) {
      out.push(i);
      return;
    }
    if (c.kind === 'fixed') {
      const at = reference?.[c.anchor];
      const p = points[c.anchor];
      if (at && !(Math.hypot(at.x - p.x, at.y - p.y) <= tolerance)) out.push(i);
      return;
    }
    if (c.kind === 'onPath') x[param] = nearestParam(c, x, points.length, opts.projections?.[i]);
    slack.fill(0);
    writeResiduals(c, x, spaceOf(i), r, 0, rounding, param);
    const rows = residualRows(c);
    if (!(residualSize(r, 0, rows) <= tolerance + residualSize(slack, 0, rows))) out.push(i);
  });
  return out;
}
