/**
 * Distinguished points on one Bézier segment: its middle by length, where its
 * tangent turns horizontal or vertical, and where a line from an outside
 * point meets it at a tangent or at a right angle.
 */

import type { Point } from '../paths/cubicMath';
import { quadraticRoots } from '../curve';
import { polynomialRoots01 } from '../polyRoots';
import { type Seg } from '../booleans/contourSegments';
import { flatPoints, segmentLength, segmentTAtLength } from '../paths/segmentLength';

/** The parameter at the middle of `s` by arc length. */
export function segmentMidT(s: Seg): number {
  if (s.length === 2) return 0.5;
  const c = flatPoints(s);
  const total = segmentLength(c, 2);
  return total > 0 ? segmentTAtLength(c, 2, total / 2, total) : 0.5;
}

/** Roots of a quadratic a t² + b t + c in [0, 1]. */
function unitQuadraticRoots(a: number, b: number, c: number): number[] {
  const inside = (t: number) => t >= -1e-9 && t <= 1 + 1e-9;
  return quadraticRoots(a, b, c).filter(inside).map((t) => Math.min(1, Math.max(0, t)));
}

/** Parameters on a curved segment, its ends included, where its tangent is
 *  horizontal or vertical, or a cusp turns either coordinate. None on a line. */
export function segmentExtremaT(s: Seg): number[] {
  if (s.length === 2) return [];
  const n = s.length - 1;
  // Derivative control points, then the derivative in power form per axis.
  const d: Point[] = [];
  for (let i = 0; i < n; i++) d.push({ x: n * (s[i + 1].x - s[i].x), y: n * (s[i + 1].y - s[i].y) });
  const axis = (k: 'x' | 'y'): number[] => {
    const start = d[0]![k], middle = d[1]![k];
    if (d.length === 2) return unitQuadraticRoots(0, middle - start, start);
    const end = d[2]![k];
    if (end === 0 && (start !== 0 || middle !== 0)) {
      // Factor out (1 − t) so the endpoint root stays exact.
      return [1, ...unitQuadraticRoots(0, 2 * middle - start, start)];
    }
    return unitQuadraticRoots(start - 2 * middle + end, 2 * (middle - start), start);
  };
  // A double root, or a cusp where both axes turn at once, is one parameter.
  const ts = [...axis('x'), ...axis('y')].sort((p, q) => p - q);
  if (ts.length === 0) return ts;
  const powers = relativePowers(s, s[0]!);
  const rounding = 8 * Number.EPSILON * Math.max(...d.map((p) => Math.hypot(p.x, p.y)));
  return ts.filter((t, i) => {
    if (i > 0 && t - ts[i - 1] <= 1e-9) return false;
    if (t === 0 || t === 1) return axisAligned(endpointTangent(s, t));
    const { along, order } = limitingTangent(powers, t, rounding);
    return along !== null && (order < 3 || axisAligned(along));
  });
}

function axisAligned(along: Point | null): boolean {
  return along !== null && (along.x === 0 || along.y === 0);
}

/** Coefficients of the segment relative to the query point, in ascending powers of its parameter. */
function relativePowers(s: Seg, o: Point): Point[] {
  const p = s[0];
  const q = s[1];
  const powers = [{ x: p.x - o.x, y: p.y - o.y }];
  const degree = s.length - 1;
  powers.push({ x: degree * (q.x - p.x), y: degree * (q.y - p.y) });
  if (s.length >= 3) {
    const r = s[2]!;
    const x = (r.x - q.x) - (q.x - p.x);
    const y = (r.y - q.y) - (q.y - p.y);
    const scale = s.length === 3 ? 1 : 3;
    powers.push({ x: scale * x, y: scale * y });
    if (s.length === 4) {
      const end = s[3];
      powers.push({ x: (end.x - r.x) - (r.x - q.x) - x, y: (end.y - r.y) - (r.y - q.y) - y });
    }
  }
  return powers;
}

function endpointTangent(s: Seg, t: 0 | 1): Point | null {
  const end = t === 0 ? s[0]! : s[s.length - 1]!;
  for (let i = 1; i < s.length; i++) {
    const handle = s[t === 0 ? i : s.length - 1 - i]!;
    if (Math.fround(handle.x) !== Math.fround(end.x) || Math.fround(handle.y) !== Math.fround(end.y)) {
      return { x: handle.x - end.x, y: handle.y - end.y };
    }
  }
  return null;
}

function endpointContact(s: Seg, o: Point, t: 0 | 1): { at: Point; along: Point | null } {
  const end = t === 0 ? s[0]! : s[s.length - 1]!;
  return { at: { x: end.x - o.x, y: end.y - o.y }, along: endpointTangent(s, t) };
}

/** A derivative this small beside the segment's own is none: a cusp stored in float32 misses zero by a tenth of it. */
const STILL = 1e-6;

/** `Σ a[i] tⁱ` at `t`, and its first derivative there longer than `still`, null when none is. */
function limitingTangent(powers: readonly Point[], t: number, still: number): { at: Point; along: Point | null; order: number } {
  let terms = powers;
  const evaluate = () => terms.reduceRight((v, a) => ({ x: v.x * t + a.x, y: v.y * t + a.y }), { x: 0, y: 0 });
  const at = evaluate();
  for (let order = 1; order < powers.length; order++) {
    terms = terms.slice(1).map((a, i) => ({ x: a.x * (i + 1), y: a.y * (i + 1) }));
    const along = evaluate();
    if (Math.hypot(along.x, along.y) > still) return { at, along, order };
  }
  return { at, along: null, order: powers.length };
}

/** The parameter nearest `t` where the derivative of `Σ a[i] tⁱ` is least, a root there being good only to half a
 *  double's digits. */
function stillest(powers: readonly Point[], t: number): number {
  for (let i = 0; i < 4; i++) {
    let d = { x: 0, y: 0 }, dd = { x: 0, y: 0 };
    for (let k = powers.length - 1; k >= 1; k--) {
      dd = { x: dd.x * t + d.x, y: dd.y * t + d.y };
      d = { x: d.x * t + k * powers[k]!.x, y: d.y * t + k * powers[k]!.y };
    }
    const len2 = dd.x * dd.x + dd.y * dd.y;
    if (!(len2 > 0)) return t;
    t = Math.min(1, Math.max(0, t - (d.x * dd.x + d.y * dd.y) / len2));
  }
  return t;
}

/** Where `product(B − o, B′)` is zero, a parameter where `B′` itself vanishes counting only where the curve's
 *  limiting tangent makes it so. */
function contactRoots(s: Seg, o: Point, product: (a: Point, b: Point) => number): number[] {
  const powers = relativePowers(s, o);
  const coefficients = Array<number>(2 * powers.length - 2).fill(0);
  for (const [i, a] of powers.entries()) {
    for (let j = 1; j < powers.length; j++) {
      coefficients[i + j - 1] += j * product(a, powers[j]!);
    }
  }
  const still = STILL * Math.max(...powers.slice(1).map((a, i) => (i + 1) * Math.hypot(a.x, a.y)));
  const out: number[] = [];
  for (const root of polynomialRoots01(coefficients)) {
    let t = root;
    const stationary = t > 0 && t < 1 && limitingTangent(powers, t, still).order > 1;
    if (stationary) t = stillest(powers, t);
    if (t === 0 || t === 1 || stationary) {
      const contact = t === 0 || t === 1 ? endpointContact(s, o, t) : limitingTangent(powers, t, still);
      const { at, along } = contact;
      if (!along || Math.abs(product(at, along)) > STILL * Math.hypot(at.x, at.y) * Math.hypot(along.x, along.y)) continue;
    }
    if (out.length === 0 || t !== out[out.length - 1]) out.push(t === 0 ? 0 : t);
  }
  return out;
}

/** Parameters where a line from `o` touches curved segment `s` at a tangent.
 *  None on a line, whose tangent is everywhere its own direction. */
export function tangentTsFrom(s: Seg, o: Point): number[] {
  return s.length === 2 ? [] : contactRoots(s, o, (a, b) => a.x * b.y - a.y * b.x);
}

/** Parameters where a line from `o` meets `s` at a right angle: the feet of
 *  the perpendiculars dropped from `o`, ends of the segment excepted unless
 *  the right angle falls exactly there. */
export function perpendicularTsFrom(s: Seg, o: Point): number[] {
  return contactRoots(s, o, (a, b) => a.x * b.x + a.y * b.y);
}
