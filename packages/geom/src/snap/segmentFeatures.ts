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
 *  horizontal or vertical — the local extremes in x or y. None on a line. */
export function segmentExtremaT(s: Seg): number[] {
  if (s.length === 2) return [];
  const n = s.length - 1;
  // Derivative control points, then the derivative in power form per axis.
  const d: Point[] = [];
  for (let i = 0; i < n; i++) d.push({ x: n * (s[i + 1].x - s[i].x), y: n * (s[i + 1].y - s[i].y) });
  const axis = (k: 'x' | 'y'): number[] => d.length === 2
    ? unitQuadraticRoots(0, d[1][k] - d[0][k], d[0][k])
    : unitQuadraticRoots(d[0][k] - 2 * d[1][k] + d[2][k], 2 * (d[1][k] - d[0][k]), d[0][k]);
  // A double root, or a cusp where both axes turn at once, is one parameter.
  const ts = [...axis('x'), ...axis('y')].sort((p, q) => p - q);
  return ts.filter((t, i) => i === 0 || t - ts[i - 1] > 1e-9);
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

function contactRoots(s: Seg, o: Point, product: (a: Point, b: Point) => number): number[] {
  const powers = relativePowers(s, o);
  const coefficients = Array<number>(2 * powers.length - 2).fill(0);
  for (const [i, a] of powers.entries()) {
    for (let j = 1; j < powers.length; j++) {
      coefficients[i + j - 1] += j * product(a, powers[j]!);
    }
  }
  return polynomialRoots01(coefficients).map((t) => t === 0 ? 0 : t);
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
