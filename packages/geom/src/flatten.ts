/**
 * Bezier flattening — subdivide cubic and quadratic segments into polyline
 * approximations within a flatness tolerance.
 *
 * The flatness metric is the maximum distance from any control point to the
 * chord between endpoints.
 *
 * Tolerance is in world units. 0.5 is a sensible default for screen-rate
 * rendering at 1× zoom; consumers that zoom in heavily should pass a
 * tighter tolerance.
 */

import { pointSegmentDistance } from './points2';

/** The tolerance, in world units, the flatteners use when none is given. */
export const DEFAULT_FLATTEN_TOLERANCE = 0.5;

/** Floor for a non-positive or NaN tolerance. Without it the flatness test can
 *  never be satisfied and the subdivision recurses until the stack blows. */
const MIN_FLATTEN_TOLERANCE = 1e-6;

/** Subdivision ceiling. The tolerance floor bounds the common runaway; this
 *  bounds the other one, coordinates large enough that reaching 1e-6 takes
 *  hundreds of levels. Error falls roughly 4x per level, so 16 is far beyond
 *  any tolerance a caller can mean. */
export const MAX_FLATTEN_DEPTH = 16;

function usableTolerance(tolerance: number): number {
  return tolerance > 0 ? tolerance : MIN_FLATTEN_TOLERANCE;
}

function finite6(a: number, b: number, c: number, d: number, e: number, f: number): boolean {
  return Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c)
    && Number.isFinite(d) && Number.isFinite(e) && Number.isFinite(f);
}

function finite8(
  a: number, b: number, c: number, d: number,
  e: number, f: number, g: number, h: number,
): boolean {
  return finite6(a, b, c, d, e, f) && Number.isFinite(g) && Number.isFinite(h);
}

/**
 * A symmetric linear map `[[p, q], [q, r]]`, `x' = p·x + q·y, y' = q·x + r·y`, invertible: the space an offset edge
 * is measured in, as `ExtractOptions.offsetSpace` names it.
 */
export interface SymmetricMap2 {
  readonly p: number;
  readonly q: number;
  readonly r: number;
}

/** Whether edges `offset` out from a curve stay within `tolerance` of the line
 *  `offset` out from its chord, where the curve itself strays `off` from the
 *  chord. The derivative is a positive blend of the nonzero legs, so none of
 *  its normals leans farther from the chord's than the farthest leg does. A lean
 *  of `t` strays `offset * (1 - cos t)` across the chord and `offset * sin t`
 *  along it. The part along it is covered by the next chord's edge, except at
 *  an `openEnd` of the whole line, where there is no next chord. With `space`,
 *  `offset` is a distance there and each normal is taken there, so the lean is
 *  measured between directions mapped into it and the edges' gap mapped back out
 *  before it is held to the tolerance. */
function edgesWithin(
  x0: number, y0: number, x1: number, y1: number,
  x2: number, y2: number, x3: number, y3: number,
  offset: number, off: number, tolerance: number, openEnd: boolean, space?: SymmetricMap2,
): boolean {
  const dx = x3 - x0, dy = y3 - y0;
  const length = Math.hypot(dx, dy);
  if (length === 0) return x0 === x1 && y0 === y1 && x0 === x2 && y0 === y2;
  const ux = dx / length, uy = dy / length;
  const reach = Math.abs(offset);
  const within = space ? edgeWithinIn(space, ux, uy, reach, off, tolerance, openEnd) : (x: number, y: number): boolean => {
    const leg = Math.hypot(x, y);
    if (leg === 0) return true;
    const cos = (x * ux + y * uy) / leg;
    if (!(cos > 0)) return false;
    const across = off + reach * (1 - cos);
    return (openEnd ? Math.hypot(across, (reach * (x * uy - y * ux)) / leg) : across) <= tolerance;
  };
  return within(x1 - x0, y1 - y0) && within(x2 - x1, y2 - y1) && within(x3 - x2, y3 - y2);
}

/** {@link edgesWithin}'s test of one leg, for a chord along the unit `(ux, uy)` whose edges are `reach` out in
 *  `space`. */
function edgeWithinIn(
  space: SymmetricMap2, ux: number, uy: number, reach: number, off: number, tolerance: number, openEnd: boolean,
): (x: number, y: number) => boolean {
  const { p, q, r } = space;
  const det = p * r - q * q;
  const cx0 = p * ux + q * uy, cy0 = q * ux + r * uy;
  const cl = Math.hypot(cx0, cy0);
  const cx = cx0 / cl, cy = cy0 / cl;
  return (x: number, y: number): boolean => {
    const lx0 = p * x + q * y, ly0 = q * x + r * y;
    const ll = Math.hypot(lx0, ly0);
    if (ll === 0) return true;
    const lx = lx0 / ll, ly = ly0 / ll;
    if (!(lx * cx + ly * cy > 0)) return false;
    // The leg's edge less the chord's, both `reach` out along their normals there, mapped back out.
    const ex = reach * (cy - ly), ey = reach * (lx - cx);
    const wx = (r * ex - q * ey) / det, wy = (p * ey - q * ex) / det;
    const across = off + Math.abs(wy * ux - wx * uy);
    return (openEnd ? Math.hypot(across, wx * ux + wy * uy) : across) <= tolerance;
  };
}

/**
 * Recursively subdivide a cubic bezier (P0..P3) and append `lineTo`-style
 * vertices to `out` (interleaved x,y). The starting endpoint is *not*
 * appended — callers usually emitted it as the segment's previous vertex.
 */
export function flattenCubic(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  x3: number, y3: number,
  tolerance: number,
  out: number[],
): void {
  if (!finite8(x0, y0, x1, y1, x2, y2, x3, y3)) {
    out.push(x3, y3);
    return;
  }
  flattenCubicRec(x0, y0, x1, y1, x2, y2, x3, y3, usableTolerance(tolerance), out, 0);
}

function flattenCubicRec(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  x3: number, y3: number,
  tolerance: number,
  out: number[],
  depth: number,
): void {
  const d1 = pointSegmentDistance(x1, y1, x0, y0, x3, y3);
  const d2 = pointSegmentDistance(x2, y2, x0, y0, x3, y3);
  if (Math.max(d1, d2) <= tolerance || depth >= MAX_FLATTEN_DEPTH) {
    out.push(x3, y3);
    return;
  }
  // De Casteljau split at t=0.5
  const x01 = (x0 + x1) * 0.5, y01 = (y0 + y1) * 0.5;
  const x12 = (x1 + x2) * 0.5, y12 = (y1 + y2) * 0.5;
  const x23 = (x2 + x3) * 0.5, y23 = (y2 + y3) * 0.5;
  const x012 = (x01 + x12) * 0.5, y012 = (y01 + y12) * 0.5;
  const x123 = (x12 + x23) * 0.5, y123 = (y12 + y23) * 0.5;
  const x0123 = (x012 + x123) * 0.5, y0123 = (y012 + y123) * 0.5;
  flattenCubicRec(x0, y0, x01, y01, x012, y012, x0123, y0123, tolerance, out, depth + 1);
  flattenCubicRec(x0123, y0123, x123, y123, x23, y23, x3, y3, tolerance, out, depth + 1);
}

/** Recursively subdivide a quadratic bezier (P0, P1, P2). */
export function flattenQuadratic(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  tolerance: number,
  out: number[],
): void {
  if (!finite6(x0, y0, x1, y1, x2, y2)) {
    out.push(x2, y2);
    return;
  }
  flattenQuadraticRec(x0, y0, x1, y1, x2, y2, usableTolerance(tolerance), out, 0);
}

function flattenQuadraticRec(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  tolerance: number,
  out: number[],
  depth: number,
): void {
  const d = pointSegmentDistance(x1, y1, x0, y0, x2, y2);
  if (d <= tolerance || depth >= MAX_FLATTEN_DEPTH) {
    out.push(x2, y2);
    return;
  }
  const x01 = (x0 + x1) * 0.5, y01 = (y0 + y1) * 0.5;
  const x12 = (x1 + x2) * 0.5, y12 = (y1 + y2) * 0.5;
  const x012 = (x01 + x12) * 0.5, y012 = (y01 + y12) * 0.5;
  flattenQuadraticRec(x0, y0, x01, y01, x012, y012, tolerance, out, depth + 1);
  flattenQuadraticRec(x012, y012, x12, y12, x2, y2, tolerance, out, depth + 1);
}

/**
 * Like `flattenCubic` but also appends to `arcOut`, for each new flattened
 * point, its *cumulative distance from the segment start* — not a normalized
 * fraction. The caller divides each by the segment's total flattened arc
 * length to yield t ∈ (0, 1]. With `offset`, each piece is also fine enough
 * that edges that far out from it stay within the tolerance. `startOpen` and
 * `endOpen` say whether the curve's ends are open; at one joined to another
 * segment, that segment's edge covers what this one's falls short by. With
 * `offsetSpace`, `offset` is a distance in that space and each edge's normal is
 * taken there, as a stroke built in a stretched space draws its edges.
 */
export function flattenCubicWithArcLen(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  x3: number, y3: number,
  tolerance: number,
  out: number[],
  arcOut: number[],
  offset = 0,
  startOpen = true,
  endOpen = true,
  offsetSpace?: SymmetricMap2,
): number {
  if (!finite8(x0, y0, x1, y1, x2, y2, x3, y3)) {
    out.push(x3, y3);
    arcOut.push(0);
    return 0;
  }
  return flattenCubicArcRec(
    x0, y0, x1, y1, x2, y2, x3, y3, usableTolerance(tolerance), offset, out, arcOut, 0, 0, startOpen, endOpen, offsetSpace,
  );
}

function flattenCubicArcRec(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  x3: number, y3: number,
  tolerance: number,
  offset: number,
  out: number[],
  arcOut: number[],
  accum: number,
  depth: number,
  atStart: boolean,
  atEnd: boolean,
  space: SymmetricMap2 | undefined,
): number {
  const d1 = pointSegmentDistance(x1, y1, x0, y0, x3, y3);
  const d2 = pointSegmentDistance(x2, y2, x0, y0, x3, y3);
  const flat = Math.max(d1, d2) <= tolerance
    && (offset === 0 || edgesWithin(x0, y0, x1, y1, x2, y2, x3, y3, offset, Math.max(d1, d2), tolerance, atStart || atEnd, space));
  if (flat || depth >= MAX_FLATTEN_DEPTH) {
    const seg = Math.hypot(x3 - x0, y3 - y0);
    accum += seg;
    out.push(x3, y3);
    arcOut.push(accum);
    return accum;
  }
  const x01 = (x0 + x1) * 0.5, y01 = (y0 + y1) * 0.5;
  const x12 = (x1 + x2) * 0.5, y12 = (y1 + y2) * 0.5;
  const x23 = (x2 + x3) * 0.5, y23 = (y2 + y3) * 0.5;
  const x012 = (x01 + x12) * 0.5, y012 = (y01 + y12) * 0.5;
  const x123 = (x12 + x23) * 0.5, y123 = (y12 + y23) * 0.5;
  const x0123 = (x012 + x123) * 0.5, y0123 = (y012 + y123) * 0.5;
  accum = flattenCubicArcRec(x0, y0, x01, y01, x012, y012, x0123, y0123, tolerance, offset, out, arcOut, accum, depth + 1, atStart, false, space);
  accum = flattenCubicArcRec(x0123, y0123, x123, y123, x23, y23, x3, y3, tolerance, offset, out, arcOut, accum, depth + 1, false, atEnd, space);
  return accum;
}

/** Flatten a quadratic bezier into line segments within `tolerance`, appending
 *  points to `out` and their cumulative arc lengths to `arcOut`. The arc
 *  lengths are what lets per-anchor color and dash phase be interpolated
 *  evenly along the curve rather than per segment. `offset`, `startOpen`,
 *  `endOpen` and `offsetSpace` are as in `flattenCubicWithArcLen`. */
export function flattenQuadraticWithArcLen(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  tolerance: number,
  out: number[],
  arcOut: number[],
  offset = 0,
  startOpen = true,
  endOpen = true,
  offsetSpace?: SymmetricMap2,
): number {
  if (!finite6(x0, y0, x1, y1, x2, y2)) {
    out.push(x2, y2);
    arcOut.push(0);
    return 0;
  }
  return flattenQuadraticArcRec(
    x0, y0, x1, y1, x2, y2, usableTolerance(tolerance), offset, out, arcOut, 0, 0, startOpen, endOpen, offsetSpace,
  );
}

function flattenQuadraticArcRec(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  tolerance: number,
  offset: number,
  out: number[],
  arcOut: number[],
  accum: number,
  depth: number,
  atStart: boolean,
  atEnd: boolean,
  space: SymmetricMap2 | undefined,
): number {
  const d = pointSegmentDistance(x1, y1, x0, y0, x2, y2);
  const flat = d <= tolerance
    && (offset === 0 || edgesWithin(x0, y0, x1, y1, x2, y2, x2, y2, offset, d, tolerance, atStart || atEnd, space));
  if (flat || depth >= MAX_FLATTEN_DEPTH) {
    const seg = Math.hypot(x2 - x0, y2 - y0);
    accum += seg;
    out.push(x2, y2);
    arcOut.push(accum);
    return accum;
  }
  const x01 = (x0 + x1) * 0.5, y01 = (y0 + y1) * 0.5;
  const x12 = (x1 + x2) * 0.5, y12 = (y1 + y2) * 0.5;
  const x012 = (x01 + x12) * 0.5, y012 = (y01 + y12) * 0.5;
  accum = flattenQuadraticArcRec(x0, y0, x01, y01, x012, y012, tolerance, offset, out, arcOut, accum, depth + 1, atStart, false, space);
  accum = flattenQuadraticArcRec(x012, y012, x12, y12, x2, y2, tolerance, offset, out, arcOut, accum, depth + 1, false, atEnd, space);
  return accum;
}

