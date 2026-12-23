/** Where straight segments cross each other and curves. */

import type { Point } from '../paths/cubicMath';
import { bernsteinRoots, evalSeg, sideCoeffs, type Seg } from '../booleans/contourSegments';
import { nearlyParallel } from '../scalar';
import type { SegmentCrossing } from './segmentIntersections';

/** Crossings closer than this along both parameters are one crossing. */
export const SAME_T = 1e-7;

/** Where chords p0→p1 and q0→q1 cross, as parameters on each, or null when
 *  they are parallel or miss. `slack` widens [0, 1] on both. */
export function chordCross(p0: Point, p1: Point, q0: Point, q1: Point, slack: number): [number, number] | null {
  const rx = p1.x - p0.x, ry = p1.y - p0.y;
  const sx = q1.x - q0.x, sy = q1.y - q0.y;
  const den = rx * sy - ry * sx;
  if (den === 0) return null;
  const qx = q0.x - p0.x, qy = q0.y - p0.y;
  const u = (qx * sy - qy * sx) / den;
  const v = (qx * ry - qy * rx) / den;
  if (u < -slack || u > 1 + slack || v < -slack || v > 1 + slack) return null;
  return [u, v];
}

/** Where the point `p` lies on the line `q0`–`q1` of squared length `ss`, as that line's parameter, or null. */
function pointOnLine(p: Point, q0: Point, q1: Point, ss: number): number | null {
  if (ss === 0) return p.x === q0.x && p.y === q0.y ? 0 : null;
  const sx = q1.x - q0.x, sy = q1.y - q0.y;
  const off = (p.x - q0.x) * sy - (p.y - q0.y) * sx;
  if (off * off > 1e-24 * ss * ss) return null;
  const tb = ((p.x - q0.x) * sx + (p.y - q0.y) * sy) / ss;
  return tb >= 0 && tb <= 1 ? tb : null;
}

/** The ends of the stretch two collinear lines share, one point where they
 *  only touch end to end or one has no length, and none when they are apart or not collinear. */
export function collinearOverlap(p0: Point, p1: Point, q0: Point, q1: Point): SegmentCrossing[] {
  const rx = p1.x - p0.x, ry = p1.y - p0.y;
  const sx = q1.x - q0.x, sy = q1.y - q0.y;
  const rr = rx * rx + ry * ry, ss = sx * sx + sy * sy;
  if (rr === 0) {
    const tb = pointOnLine(p0, q0, q1, ss);
    return tb === null ? [] : [{ ta: 0, tb, x: p0.x, y: p0.y }];
  }
  if (ss === 0) {
    const ta = pointOnLine(q0, p0, p1, rr);
    return ta === null ? [] : [{ ta, tb: 0, x: q0.x, y: q0.y }];
  }
  const off = (q0.x - p0.x) * ry - (q0.y - p0.y) * rx;
  if (off * off > 1e-24 * rr * Math.max(rr, ss)) return [];
  const onA = (q: Point) => ((q.x - p0.x) * rx + (q.y - p0.y) * ry) / rr;
  const onB = (p: Point) => ((p.x - q0.x) * sx + (p.y - q0.y) * sy) / ss;
  const u0 = onA(q0), u1 = onA(q1);
  const lo = Math.max(0, Math.min(u0, u1)), hi = Math.min(1, Math.max(u0, u1));
  if (lo > hi) return [];
  const at = (ta: number): SegmentCrossing => {
    const x = ta === 1 ? p1.x : p0.x + rx * ta, y = ta === 1 ? p1.y : p0.y + ry * ta;
    return { ta, tb: Math.min(1, Math.max(0, onB({ x, y }))), x, y };
  };
  return lo === hi ? [at(lo)] : [at(lo), at(hi)];
}

/** Where lines `a` and `b` cross, or the ends of the stretch they share. */
export function lineLineCrossings(a: Seg, b: Seg): SegmentCrossing[] {
  const [p0, p1] = a, [q0, q1] = b;
  if (nearlyParallel(p1.x - p0.x, p1.y - p0.y, q1.x - q0.x, q1.y - q0.y)) return collinearOverlap(p0, p1, q0, q1);
  const uv = chordCross(p0, p1, q0, q1, 1e-12);
  if (!uv) return [];
  const ta = Math.min(1, Math.max(0, uv[0]));
  const tb = Math.min(1, Math.max(0, uv[1]));
  const p = evalSeg(a, ta);
  return [{ ta, tb, x: p.x, y: p.y }];
}

/** Where `line` crosses or touches `curve`, sorted along whichever is segment `a`; null when the line has no
 *  length or the curve runs along it. */
export function lineCurveCrossings(line: Seg, curve: Seg, lineFirst: boolean): SegmentCrossing[] | null {
  const [start, end] = line;
  const dx = end.x - start.x, dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  const dir = { x: dx / length, y: dy / length };
  const sides = sideCoeffs(curve, start, dir);
  if (sides.every((s) => s === 0)) return null;
  const hits: SegmentCrossing[] = [];
  let last = -Infinity;
  for (const t of bernsteinRoots(sides)) {
    const p = evalSeg(curve, t);
    const u = ((p.x - start.x) * dir.x + (p.y - start.y) * dir.y) / length;
    if (u < -1e-12 || u > 1 + 1e-12 || t - last < SAME_T) continue;
    const along = Math.min(1, Math.max(0, u));
    hits.push({ ta: lineFirst ? along : t, tb: lineFirst ? t : along, x: p.x, y: p.y });
    last = t;
  }
  return hits.sort((a, b) => a.ta - b.ta);
}
