/** Where two Bézier segments cross, by subdivision then Newton refinement. */

import type { Point } from '../paths/cubicMath';
import { evalSeg, derivSeg, bernsteinRoots, sideCoeffs, type Seg } from '../booleans/contourSegments';
import { nearlyParallel, lerp } from '../scalar';
import { pointSegmentDistance } from '../points2';

/** One crossing of segments `a` and `b`: the parameter on each, and the point. */
export interface SegmentCrossing {
  ta: number;
  tb: number;
  x: number;
  y: number;
}

/** Subdivision stops once both pieces are this flat (world units). */
const FLAT = 1e-4;
const MAX_DEPTH = 48;
/** Crossings closer than this along both parameters are one crossing. */
const SAME_T = 1e-7;
/** Two overlapping curves cross everywhere; by default, stop collecting past this. */
const MAX_HITS = 16;

interface Piece {
  pts: Seg;
  t0: number;
  t1: number;
}

function boxOf(pts: Seg): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  return [x0, y0, x1, y1];
}

/** How far the control points stray from the chord, as a segment: a control
 *  on the chord's line but past its end pulls the curve past it. Zero for a line. */
function flatness(pts: Seg): number {
  if (pts.length === 2) return 0;
  const a = pts[0], b = pts[pts.length - 1];
  let worst = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = pointSegmentDistance(pts[i].x, pts[i].y, a.x, a.y, b.x, b.y);
    if (d > worst) worst = d;
  }
  return worst;
}

/** De Casteljau at one half, for a segment of any degree. */
function halve(p: Piece): [Piece, Piece] {
  let row = p.pts;
  const left: Point[] = [row[0]];
  const right: Point[] = [row[row.length - 1]];
  while (row.length > 1) {
    const next: Point[] = [];
    for (let i = 0; i + 1 < row.length; i++) {
      next.push({ x: (row[i].x + row[i + 1].x) / 2, y: (row[i].y + row[i + 1].y) / 2 });
    }
    row = next;
    left.push(row[0]);
    right.unshift(row[row.length - 1]);
  }
  const tm = (p.t0 + p.t1) / 2;
  return [{ pts: left, t0: p.t0, t1: tm }, { pts: right, t0: tm, t1: p.t1 }];
}

/** Where chords p0→p1 and q0→q1 cross, as parameters on each, or null when
 *  they are parallel or miss. `slack` widens [0, 1] on both. */
function chordCross(p0: Point, p1: Point, q0: Point, q1: Point, slack: number): [number, number] | null {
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
function collinearOverlap(p0: Point, p1: Point, q0: Point, q1: Point): SegmentCrossing[] {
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

/** The parameter on `seg`, within flat `piece` of it, whose point lies `u` along the piece's chord. */
function paramAlongChord(seg: Seg, piece: Piece, u: number): number {
  if (u <= 0) return piece.t0;
  if (u >= 1) return piece.t1;
  if (seg.length === 2) return lerp(piece.t0, piece.t1, u);
  const c0 = piece.pts[0], c1 = piece.pts[piece.pts.length - 1];
  const rx = c1.x - c0.x, ry = c1.y - c0.y, rr = rx * rx + ry * ry;
  let lo = piece.t0, hi = piece.t1;
  for (let i = 0; i < 60 && lo < hi; i++) {
    const mid = (lo + hi) / 2;
    const p = evalSeg(seg, mid);
    if (((p.x - c0.x) * rx + (p.y - c0.y) * ry) / rr < u) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Newton on A(ta) − B(tb) = 0, kept inside [0, 1]. */
function refine(a: Seg, b: Seg, ta: number, tb: number): [number, number] {
  for (let i = 0; i < 12; i++) {
    const pa = evalSeg(a, ta), pb = evalSeg(b, tb);
    const fx = pa.x - pb.x, fy = pa.y - pb.y;
    if (Math.abs(fx) + Math.abs(fy) < 1e-12) break;
    const da = derivSeg(a, ta), db = derivSeg(b, tb);
    // J = [da, -db]; solve J·[δa, δb] = −f.
    const det = -da.x * db.y + da.y * db.x;
    if (det === 0) break;
    const dta = (-fx * -db.y - -fy * -db.x) / det;
    const dtb = (da.x * -fy - da.y * -fx) / det;
    ta = Math.min(1, Math.max(0, ta + dta));
    tb = Math.min(1, Math.max(0, tb + dtb));
  }
  return [ta, tb];
}

function lineCurveCrossings(line: Seg, curve: Seg, lineFirst: boolean): SegmentCrossing[] | null {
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

/**
 * Every point where segment `a` crosses or touches segment `b` — each a line,
 * quadratic or cubic given by its control points — with the parameter on
 * each. Isolated intersections with a line are solved in parameter space.
 * Pairs of curves are subdivided, and chord intersections are refined.
 * Segments that overlap or run nearly along each other report at most
 * `maxHits` points of the stretch. Sorted by `ta`.
 */
export function segmentCrossings(a: Point[], b: Point[], maxHits = MAX_HITS): SegmentCrossing[] {
  maxHits = Math.floor(maxHits);
  if (!(maxHits > 0)) return [];
  if (a.length === 2 && b.length === 2) {
    const [p0, p1] = a, [q0, q1] = b;
    if (nearlyParallel(p1.x - p0.x, p1.y - p0.y, q1.x - q0.x, q1.y - q0.y)) return collinearOverlap(p0, p1, q0, q1).slice(0, maxHits);
    const uv = chordCross(a[0], a[1], b[0], b[1], 1e-12);
    if (!uv) return [];
    const ta = Math.min(1, Math.max(0, uv[0]));
    const tb = Math.min(1, Math.max(0, uv[1]));
    const p = evalSeg(a, ta);
    return [{ ta, tb, x: p.x, y: p.y }];
  }
  const exact = a.length === 2 ? lineCurveCrossings(a, b, true)
    : b.length === 2 ? lineCurveCrossings(b, a, false) : null;
  if (exact !== null) return exact.slice(0, maxHits);
  const extent = (points: Seg) => {
    const [x0, y0, x1, y1] = boxOf(points);
    return Math.hypot(x1 - x0, y1 - y0);
  };
  const residual = 1e-6 * (1 + Math.max(extent(a), extent(b)));
  const out: SegmentCrossing[] = [];
  const add = (ta: number, tb: number) => {
    if (out.length >= maxHits) return;
    const pa = evalSeg(a, ta), pb = evalSeg(b, tb);
    if (Math.hypot(pa.x - pb.x, pa.y - pb.y) > residual) return;
    if (out.some((h) => Math.abs(h.ta - ta) < SAME_T && Math.abs(h.tb - tb) < SAME_T)) return;
    out.push({ ta, tb, x: pa.x, y: pa.y });
  };
  // The chord test's slack reaches past the ends, and refinement may stop before it clamps.
  const push = (ta: number, tb: number) =>
    add(...refine(a, b, Math.min(1, Math.max(0, ta)), Math.min(1, Math.max(0, tb))));
  const stack: Array<[Piece, Piece, number]> = [[{ pts: a, t0: 0, t1: 1 }, { pts: b, t0: 0, t1: 1 }, 0]];
  while (stack.length > 0 && out.length < maxHits) {
    const [p, q, depth] = stack.pop()!;
    const bp = boxOf(p.pts), bq = boxOf(q.pts);
    if (bp[0] > bq[2] + FLAT || bq[0] > bp[2] + FLAT || bp[1] > bq[3] + FLAT || bq[1] > bp[3] + FLAT) continue;
    const fp = flatness(p.pts), fq = flatness(q.pts);
    if ((fp <= FLAT && fq <= FLAT) || depth >= MAX_DEPTH) {
      const p0 = p.pts[0], p1 = p.pts[p.pts.length - 1], q0 = q.pts[0], q1 = q.pts[q.pts.length - 1];
      // Collinear chords have no crossing to refine toward: take the ends of the stretch they share.
      const shared = nearlyParallel(p1.x - p0.x, p1.y - p0.y, q1.x - q0.x, q1.y - q0.y)
        ? collinearOverlap(p0, p1, q0, q1) : [];
      for (const h of shared) add(paramAlongChord(a, p, h.ta), paramAlongChord(b, q, h.tb));
      const uv = shared.length === 0 ? chordCross(p0, p1, q0, q1, 1e-6) : null;
      if (uv) push(lerp(p.t0, p.t1, uv[0]), lerp(q.t0, q.t1, uv[1]));
      continue;
    }
    if (fp >= fq) {
      const [l, r] = halve(p);
      stack.push([l, q, depth + 1], [r, q, depth + 1]);
    } else {
      const [l, r] = halve(q);
      stack.push([p, l, depth + 1], [p, r, depth + 1]);
    }
  }
  return out.sort((h, k) => h.ta - k.ta);
}

/**
 * Where segment `pts` crosses itself, or null: only a cubic can, at the one double point of its loop. With the
 * curve as `a t³ + b t² + c t + d`, `B(s) = B(t)` for `s ≠ t` reduces to `a (σ² − π) + b σ + c = 0` in
 * `σ = s + t` and `π = s t`, two linear equations solved for both.
 */
export function segmentSelfCrossing(pts: readonly Point[]): SegmentCrossing | null {
  if (pts.length !== 4) return null;
  const [p0, p1, p2, p3] = pts;
  const ax = -p0.x + 3 * p1.x - 3 * p2.x + p3.x, ay = -p0.y + 3 * p1.y - 3 * p2.y + p3.y;
  const bx = 3 * (p0.x - 2 * p1.x + p2.x), by = 3 * (p0.y - 2 * p1.y + p2.y);
  const cx = 3 * (p1.x - p0.x), cy = 3 * (p1.y - p0.y);
  const ab = ax * by - ay * bx;
  if (nearlyParallel(ax, ay, bx, by)) return null;
  const sigma = -(ax * cy - ay * cx) / ab;
  const pi = Math.abs(ax) >= Math.abs(ay)
    ? sigma * sigma + (bx * sigma + cx) / ax
    : sigma * sigma + (by * sigma + cy) / ay;
  const disc = sigma * sigma - 4 * pi;
  if (!(disc > 0)) return null;
  const root = Math.sqrt(disc);
  const ta = (sigma - root) / 2, tb = (sigma + root) / 2;
  if (!(ta >= 0 && tb <= 1) || tb - ta < SAME_T) return null;
  const at = evalSeg(pts as Seg, ta), bt = evalSeg(pts as Seg, tb);
  return { ta, tb, x: (at.x + bt.x) / 2, y: (at.y + bt.y) / 2 };
}
