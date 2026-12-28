/** Where two curves meet: subdivision finds where they come near, and the curves themselves settle whether they do. */

import type { Point } from '../paths/cubicMath';
import { evalSeg, type Seg } from '../booleans/contourSegments';
import { lerp, nearlyParallel } from '../scalar';
import { lerpPoint, pointSegmentDistance, segmentT } from '../points2';
import { contactAtEnd, contactsNear, crossingAt, curvePair, footOn, meetsAt, sameContact, type CurvePair, type Params } from './curveContact';
import { chordCross, collinearOverlap } from './lineCrossings';
import type { SegmentCrossing } from './segmentIntersections';

/** Subdivision stops once both pieces are this flat (world units). */
const FLAT = 1e-4;
const MAX_DEPTH = 48;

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

/** Where the chords of `p` and `q` come nearest, as fractions of each chord, and how far apart they are there. */
function chordsNearest(p: Piece, q: Piece): { along: [number, number]; distance: number } {
  const p0 = p.pts[0], p1 = p.pts[p.pts.length - 1], q0 = q.pts[0], q1 = q.pts[q.pts.length - 1];
  const uv = chordCross(p0, p1, q0, q1, 0);
  let along: [number, number] = uv ?? [0, 0];
  let distance = uv ? 0 : Infinity;
  if (!uv) {
    const consider = (d: number, u: number, v: number): void => {
      if (d < distance) { distance = d; along = [u, v]; }
    };
    for (const [c, u] of [[p0, 0], [p1, 1]] as const) {
      consider(pointSegmentDistance(c.x, c.y, q0.x, q0.y, q1.x, q1.y), u, segmentT(c.x, c.y, q0.x, q0.y, q1.x, q1.y));
    }
    for (const [c, v] of [[q0, 0], [q1, 1]] as const) {
      consider(pointSegmentDistance(c.x, c.y, p0.x, p0.y, p1.x, p1.y), segmentT(c.x, c.y, p0.x, p0.y, p1.x, p1.y), v);
    }
  }
  return { along, distance };
}

/** Whether a tangent of `p` can run parallel to one of `q`. Each is a positive blend of its piece's control legs. */
function tangentsCanAlign(p: Seg, q: Seg): boolean {
  let turn = 0;
  for (let i = 1; i < p.length; i++) {
    const ux = p[i].x - p[i - 1].x, uy = p[i].y - p[i - 1].y;
    if (ux === 0 && uy === 0) continue;
    for (let j = 1; j < q.length; j++) {
      const vx = q[j].x - q[j - 1].x, vy = q[j].y - q[j - 1].y;
      if (vx === 0 && vy === 0) continue;
      const side = Math.sign(ux * vy - uy * vx);
      if (side === 0 || side === -turn) return true;
      turn = side;
    }
  }
  return false;
}

/** The contacts of `pair` on its flat pieces `p` and `q`, or near them. */
function leafContacts(pair: CurvePair, p: Piece, q: Piece, strays: number): Params[] {
  const { along, distance } = chordsNearest(p, q);
  if (distance > strays + pair.reach) return [];
  // A straight curve is one flat piece however unevenly it runs, so its parameter is read off the curve.
  const guess: Params = [
    footOn(pair.a, pair.da, lerpPoint(p.pts[0], p.pts[p.pts.length - 1], along[0]), lerp(p.t0, p.t1, along[0])),
    footOn(pair.b, pair.db, lerpPoint(q.pts[0], q.pts[q.pts.length - 1], along[1]), lerp(q.t0, q.t1, along[1])),
  ];
  const out: Params[] = [];
  for (const t of [0, 1] as const) {
    if ((t === 0 ? p.t0 : p.t1) === t) out.push(...contactAtEnd(pair, true, t, guess[1]));
    if ((t === 0 ? q.t0 : q.t1) === t) out.push(...contactAtEnd(pair, false, t, guess[0]));
  }
  const p0 = p.pts[0], p1 = p.pts[p.pts.length - 1], q0 = q.pts[0], q1 = q.pts[q.pts.length - 1];
  if (nearlyParallel(p1.x - p0.x, p1.y - p0.y, q1.x - q0.x, q1.y - q0.y)) {
    const shared = collinearOverlap(p0, p1, q0, q1)
      .map((h): Params => [paramAlongChord(pair.a, p, h.ta), paramAlongChord(pair.b, q, h.tb)]);
    const met = shared.filter((h) => meetsAt(pair, h));
    out.push(...met);
    if (met.length === 2) return out;
  }
  out.push(...contactsNear(pair, guess, tangentsCanAlign(p.pts, q.pts)));
  return out;
}

/** Up to `maxHits` points where curves `a` and `b` cross or touch, in no particular order. */
export function curveCrossings(a: Seg, b: Seg, maxHits: number): SegmentCrossing[] {
  const pair = curvePair(a, b);
  const found: Params[] = [];
  const stack: Array<[Piece, Piece, number]> = [[{ pts: pair.a, t0: 0, t1: 1 }, { pts: pair.b, t0: 0, t1: 1 }, 0]];
  while (stack.length > 0 && found.length < maxHits) {
    const [p, q, depth] = stack.pop()!;
    const bp = boxOf(p.pts), bq = boxOf(q.pts);
    if (bp[0] > bq[2] + FLAT || bq[0] > bp[2] + FLAT || bp[1] > bq[3] + FLAT || bq[1] > bp[3] + FLAT) continue;
    const fp = flatness(p.pts), fq = flatness(q.pts);
    if ((fp <= FLAT && fq <= FLAT) || depth >= MAX_DEPTH) {
      for (const c of leafContacts(pair, p, q, fp + fq)) {
        if (found.length < maxHits && !found.some((f) => sameContact(pair, f, c))) found.push(c);
      }
    } else if (fp >= fq) {
      const [l, r] = halve(p);
      stack.push([l, q, depth + 1], [r, q, depth + 1]);
    } else {
      const [l, r] = halve(q);
      stack.push([p, l, depth + 1], [p, r, depth + 1]);
    }
  }
  return found.map((c) => crossingAt(pair, c));
}
