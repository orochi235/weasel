import { lookupLength, lookupT } from './arcLookup';
import { arrivingDirection, bezierDirection, bezierPoint } from './bezier';
import { segmentArc, tableInternals, type LengthTable, type SegmentArc } from './lengthTable';
import { lerp } from '../scalar';

/**
 * The point at pen-order length `s`, and the unit tangent of the segment
 * arriving there (leaving, at a run's start); on a curve, the exact point and
 * the curve's own direction. Components past the table's
 * `dim` read 0. Clamps to the path; where two runs meet, answers the end of the
 * earlier one. A path with no length answers a zero tangent.
 */
export function pointAtLength(t: LengthTable, s: number): { point: [number, number, number]; tangent: [number, number, number] } {
  const { cum } = tableInternals(t);
  const len = Number.isNaN(s) ? 0 : Math.min(Math.max(s, 0), t.total);
  let r = 0;
  while (r < cum.length) {
    const end = t.runStart[r + 1];
    const coversLength = t.total === 0 ? cum[r].length >= 2 : end > t.runStart[r];
    if (coversLength && len <= end) break;
    r++;
  }
  if (r === cum.length) r = -1;
  if (r < 0) {
    r = t.runs.length - 1;
    while (r >= 0 && t.runs[r].points.length < t.dim) r--;
    if (r < 0) return { point: [0, 0, 0], tangent: [0, 0, 0] };
    return { point: at(t, r, 0), tangent: [0, 0, 0] };
  }
  const c = cum[r];
  let lo = 0;
  let hi = c.length - 2;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (c[mid + 1] < len) lo = mid + 1;
    else hi = mid;
  }
  return pointOnSegment(t, r, lo, len);
}

/**
 * @internal {@link pointAtLength} on a segment already found: the point at
 * pen-order length `len` on segment `i` of run `r`, `len` clamped to it.
 */
export function pointOnSegment(t: LengthTable, r: number, i: number, len: number): { point: [number, number, number]; tangent: [number, number, number] } {
  const arc = segmentArc(t, r, i);
  if (arc) {
    const u = segmentParam(t, r, i, len, arc);
    return { point: bezierPoint(arc.coords, t.dim, u), tangent: cuspTangent(t, arc, r, i, len) ?? bezierDirection(arc.coords, t.dim, u) ?? tangentNear(t, r, i) };
  }
  return { point: linePoint(t, r, i, len), tangent: tangentNear(t, r, i) };
}

/** A dip in speed narrower than this, in the curve's parameter, is a cusp. */
const CUSP_WIDTH = 1e-9;
/** How far off a solved station can be, as a share of the curve's length: twice what `lookupT` solves to. */
const SOLVED_TO = 2e-10;

/**
 * The direction segment `i` arrives in at a cusp, when the station `len` is one: the curve doubles back there, so a
 * parameter solved a hair past it would answer the direction it leaves in. Null away from a cusp.
 */
function cuspTangent(t: LengthTable, arc: SegmentArc, r: number, i: number, len: number): [number, number, number] | null {
  const { coords, lookup } = arc;
  for (const dip of lookup.dips) {
    if (!(dip.width < CUSP_WIDTH)) continue;
    const c = tableInternals(t).cum[r];
    const off = len - c[i] - lookupLength(coords, t.dim, lookup, dip.t);
    if (Math.abs(off) <= SOLVED_TO * (c[i + 1] - c[i]) + 4 * Number.EPSILON * len) return arrivingDirection(coords, t.dim, dip.t);
  }
  return null;
}

/** @internal {@link pointOnSegment}'s point alone, given the segment's `segmentArc` when the caller kept it, and
 *  written into `out` on a curve when given. */
export function pointOnSegmentOnly(
  t: LengthTable, r: number, i: number, len: number, arc: SegmentArc | null = segmentArc(t, r, i), out?: [number, number, number],
): [number, number, number] {
  return arc ? bezierPoint(arc.coords, t.dim, segmentParam(t, r, i, len, arc), out) : linePoint(t, r, i, len);
}

/**
 * @internal The parameter on segment `i` of run `r` at pen-order length `len`, given its `segmentArc`. The stations are
 * compared before any is subtracted: far along a path the difference rounds, and the segment's own end would solve to
 * a parameter short of 1.
 */
export function segmentParam(t: LengthTable, r: number, i: number, len: number, arc: SegmentArc | null): number {
  const c = tableInternals(t).cum[r];
  const start = c[i], end = c[i + 1];
  if (len <= start) return 0;
  if (len >= end) return 1;
  return arc ? lookupT(arc.coords, t.dim, arc.lookup, len - start) : (len - start) / (end - start);
}

function linePoint(t: LengthTable, r: number, i: number, len: number): [number, number, number] {
  const f = segmentParam(t, r, i, len, null);
  const a = at(t, r, i);
  const b = at(t, r, i + 1);
  return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
}

/** Point `i` of run `r`, wrapping a closed run's closing edge back to its first. */
function at(t: LengthTable, r: number, i: number): [number, number, number] {
  const { points } = t.runs[r];
  const n = Math.floor(points.length / t.dim);
  const o = (i % n) * t.dim;
  return [points[o], points[o + 1], t.dim === 3 ? points[o + 2] : 0];
}

/** The direction of segment `i`, or of the nearest one with length, looking back first. */
function tangentNear(t: LengthTable, r: number, i: number): [number, number, number] {
  const last = tableInternals(t).cum[r].length - 2;
  for (let k = i; k >= 0; k--) { const d = direction(t, r, k, 1); if (d) return d; }
  for (let k = i + 1; k <= last; k++) { const d = direction(t, r, k, 0); if (d) return d; }
  return [0, 0, 0];
}

/** Segment `i`'s direction at its end `u` (0 or 1): a curve's own there, else the chord's. */
function direction(t: LengthTable, r: number, i: number, u: number): [number, number, number] | null {
  const arc = segmentArc(t, r, i);
  const own = arc && bezierDirection(arc.coords, t.dim, u);
  if (own) return own;
  const a = at(t, r, i);
  const b = at(t, r, i + 1);
  const d: [number, number, number] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(d[0], d[1], d[2]);
  return l > 0 ? [d[0] / l, d[1] / l, d[2] / l] : null;
}

