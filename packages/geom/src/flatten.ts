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

const IDENTITY_SPACE: SymmetricMap2 = { p: 1, q: 0, r: 1 };

/** Maximum of |a sin(t) + b (cos(t) - 1)| on the tangent's angular range. */
function normalGap(a: number, b: number, lo: number, hi: number): number {
  const gap = (t: number): number => Math.abs(a * Math.sin(t) - 2 * b * Math.sin(t / 2) ** 2);
  let max = Math.max(gap(lo), gap(hi));
  const peak = Math.atan2(a, b), trough = Math.atan2(-a, -b);
  if (lo < peak && peak < hi) max = Math.max(max, gap(peak));
  if (lo < trough && trough < hi) max = Math.max(max, gap(trough));
  return max;
}

/** Bound the offset error over every tangent between the extreme control legs.
 *  At an exposed end, the along-chord error also contributes to the bound. */
function edgesWithin(
  x0: number, y0: number, x1: number, y1: number,
  x2: number, y2: number, x3: number, y3: number,
  offset: number, off: number, tolerance: number, exposed: boolean, space = IDENTITY_SPACE,
): boolean {
  const dx = x3 - x0, dy = y3 - y0;
  const length = Math.hypot(dx, dy);
  if (length === 0) return x0 === x1 && y0 === y1 && x0 === x2 && y0 === y2;
  const ux = dx / length, uy = dy / length;
  const { p, q, r } = space;
  const mx = p * ux + q * uy, my = q * ux + r * uy;
  const m = Math.hypot(mx, my), cx = mx / m, cy = my / m;
  const legAngle = (x: number, y: number): number => {
    if (x === 0 && y === 0) return 0;
    const lx = p * x + q * y, ly = q * x + r * y;
    return Math.atan2(cx * ly - cy * lx, cx * lx + cy * ly);
  };
  const a = legAngle(x1 - x0, y1 - y0), b = legAngle(x2 - x1, y2 - y1), c = legAngle(x3 - x2, y3 - y2);
  const lo = Math.min(0, a, b, c), hi = Math.max(0, a, b, c);
  if (!(lo > -Math.PI / 2 && hi < Math.PI / 2)) return false;
  // The offset difference in stroke space is -sin(t)·c + (cos(t) - 1)·normal(c).
  const scale = Math.abs(offset) / Math.abs(p * r - q * q);
  const sx = -r * cx + q * cy, sy = q * cx - p * cy;
  const nx = -r * cy - q * cx, ny = q * cy + p * cx;
  const across = off + scale * normalGap(sy * ux - sx * uy, ny * ux - nx * uy, lo, hi);
  if (!exposed) return across <= tolerance;
  const along = scale * normalGap(sx * ux + sy * uy, nx * ux + ny * uy, lo, hi);
  return Math.hypot(across, along) <= tolerance;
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
 * `endOpen` say whether the curve's ends are exposed at a cap or corner.
 * Only a smooth join can cover error extending along the chord. With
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

