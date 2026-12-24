/**
 * Fitting a run of sampled points with as few cubics as hold it within a
 * tolerance, each held to the run's end tangents: the refit `simplifyPath`
 * and `warpPath` share.
 */
import { nearestOnSegment } from '../nearest';
import { lerp } from '../scalar';
import type { PenAnchor } from './anchors';
import type { Point } from './cubicMath';
import { cubicWithin, packRun, searchHandles } from './fitHandles';
import { fitCubicWithTangents } from './schneiderFit';

/** The tolerance a refit holds to: `tolerance` when it is a number from zero up
 *  (zero taken as a hair above it), else 0.5, so a NaN from an emptied field
 *  refits as the default does rather than never matching a straight run. */
export function fitTolerance(tolerance: number | undefined): number {
  return tolerance !== undefined && tolerance >= 0 ? Math.max(tolerance, 1e-6) : 0.5;
}

/** Give `to`, an anchor a refit kept where `from` was, `from`'s corner spec. */
export function keepCorner(to: PenAnchor, from: PenAnchor): void {
  if (from.corner) to.corner = { ...from.corner };
}

/**
 * Fit `pts` with cubics held to the end tangents, each the longest stretch one
 * cubic holds within `tol`, and append the anchors after the first to `out`
 * (the first too when `out` is empty). `closing` folds the final anchor,
 * which lands on the subpath's first, into that first one. `ends` hears which of
 * `pts` each anchor appended after the first is.
 */
export function fitPointRun(
  pts: Point[], tStart: Point, tEnd: Point, tol: number, out: PenAnchor[], closing: boolean, ends?: (at: number) => void,
): void {
  if (out.length === 0) out.push({ x: pts[0].x, y: pts[0].y });
  const segs: Seg[] = [];
  fitGreedy(pts, tStart, tEnd, tol, segs);
  segs.forEach((seg, i) => {
    const prev = out[out.length - 1];
    if (seg.c1) prev.outHandle = seg.c1;
    const isLast = i === segs.length - 1;
    if (closing && isLast) {
      if (seg.c2) out[0].inHandle = seg.c2;
      return;
    }
    out.push(seg.c2 ? { x: seg.end.x, y: seg.end.y, inHandle: seg.c2 } : { x: seg.end.x, y: seg.end.y });
    ends?.(pts.indexOf(seg.end));
  });
}

type Seg = { c1?: Point; c2?: Point; end: Point };

/**
 * Each piece is a long prefix of what is left that one cubic holds, found by
 * bisecting on its end sample, then probing past the first failure at
 * doubling strides, since a longer prefix can fit where a shorter one does
 * not. A probe skips the handle search, so it costs a fit's first try. Splitting at the worst sample instead cuts where a poor first fit
 * strays most, which is rarely where a piece has to end: it refit a
 * pin-warped bar with twice the anchors it needed.
 */
function fitGreedy(pts: Point[], tStart: Point, tEnd: Point, tol: number, out: Seg[]): void {
  let from = 0;
  let tIn = tStart;
  const prefix = (to: number, quick = false) => fitOne(pts.slice(from, to + 1), tIn, neg(tangentAt(pts, to)), tol, quick);
  for (;;) {
    const whole = fitOne(pts.slice(from), tIn, tEnd, tol);
    if (whole) { out.push(whole); return; }
    let lo = from + 1;
    // Two samples always fit, held to the tangent the next piece starts along.
    let piece = prefix(lo)!;
    for (let found = true; found;) {
      let hi = pts.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        const fit = prefix(mid);
        if (fit) { lo = mid; piece = fit; } else hi = mid;
      }
      found = false;
      for (let step = 2; lo + step < pts.length - 1 && !found; step *= 2) {
        const fit = prefix(lo + step, true);
        if (fit) { lo += step; piece = fit; found = true; }
      }
    }
    out.push(piece);
    tIn = tangentAt(pts, lo);
    from = lo;
  }
}

const tangentAt = (pts: Point[], k: number): Point => unit(sub2(pts[k + 1], pts[k - 1]));

/** One cubic held to the run's end tangents within `tol` of the run both ways, or null.
 *  `quick` skips the handle search, which costs most where the fit fails. */
function fitOne(pts: Point[], tStart: Point, tEnd: Point, tol: number, quick = false): Seg | null {
  const a = pts[0];
  const e = pts[pts.length - 1];
  if (pts.length <= 2) return nearChord(chordPiece(a, e, tStart, tEnd, tol), a, tol);
  const run = packRun(pts);
  if (withinLine(pts, a, e, tol)) {
    const straight = chordPiece(a, e, tStart, tEnd, tol);
    if (!straight.c1 || cubicWithin(run, a, straight.c1, straight.c2!, e, tol)) return straight;
  }
  const { cp1, cp2 } = fitCubicWithTangents(pts, tStart, tEnd);
  if (cubicWithin(run, a, cp1, cp2, e, tol)) return { c1: cp1, c2: cp2, end: e };
  if (quick) return null;
  const found = searchHandles(run, a, e, tStart, tEnd, tol, { cp1, cp2 });
  return found && cubicWithin(run, a, found.cp1, found.cp2, e, tol) ? { c1: found.cp1, c2: found.cp2, end: e } : null;
}

/**
 * The stretch from `a` to `e` held to the tangents: a line where it would
 * part from them by under a thousandth of `tol`, else a cubic whose handles
 * run a third of the chord along them. A zero tangent holds nothing.
 */
function chordPiece(a: Point, e: Point, tStart: Point, tEnd: Point, tol: number): Seg {
  const len = Math.hypot(e.x - a.x, e.y - a.y);
  if (len === 0) return { end: e };
  const u = unit(sub2(e, a));
  const off = (t: Point, sign: number) => {
    if (t.x === 0 && t.y === 0) return 0;
    const cross = Math.abs(t.x * u.y - t.y * u.x);
    return sign * (t.x * u.x + t.y * u.y) <= 0 ? Infinity : (cross * len) / 3;
  };
  if (off(tStart, 1) <= tol * 1e-3 && off(tEnd, -1) <= tol * 1e-3) return { end: e };
  const h = len / 3;
  return { c1: { x: a.x + tStart.x * h, y: a.y + tStart.y * h }, c2: { x: e.x + tEnd.x * h, y: e.y + tEnd.y * h }, end: e };
}

/** `seg`, from `a`, with each handle cut short enough to hold the cubic within `tol` of its chord: handles weigh at
 *  most ¾ together at any point of a cubic, so it lies no farther off than ¾ of the farther one. */
function nearChord(seg: Seg, a: Point, tol: number): Seg {
  const { c1, c2, end: e } = seg;
  if (!c1 || !c2) return seg;
  const shorten = (from: Point, c: Point): Point => {
    const off = nearestOnSegment(c.x, c.y, a.x, a.y, e.x, e.y).distance;
    const k = off > 0 ? Math.min(1, (4 * tol) / (3 * off)) : 1;
    return { x: lerp(from.x, c.x, k), y: lerp(from.y, c.y, k) };
  };
  return { c1: shorten(a, c1), c2: shorten(e, c2), end: e };
}

function withinLine(pts: Point[], a: Point, e: Point, tol: number): boolean {
  for (let i = 1; i < pts.length - 1; i++) {
    if (nearestOnSegment(pts[i].x, pts[i].y, a.x, a.y, e.x, e.y).distance > tol) return false;
  }
  return true;
}

const sub2 = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });
const neg = (p: Point): Point => ({ x: -p.x, y: -p.y });
function unit(p: Point): Point {
  const len = Math.hypot(p.x, p.y);
  return len === 0 ? { x: 0, y: 0 } : { x: p.x / len, y: p.y / len };
}
