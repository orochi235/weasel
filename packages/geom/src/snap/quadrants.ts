/** The quadrant snap targets of a path: where each closed subpath crosses the lines through its center. */

import { lerp } from '../scalar';
import type { Point } from '../paths/cubicMath';
import { evalSeg, type Seg } from '../booleans/contourSegments';
import { segmentCrossings } from '../intersect/segmentIntersections';
import type { PathSegment } from '../intersect/pathSegments';
import { segmentExtremaT } from './segmentFeatures';

/** Ulps of a subpath's largest coordinate within which two crossings land on one point. */
const POINT_ULPS = 8;

/** The box `sub`'s curves reach, not their control points': each segment's ends and its extremes. */
function curveBox(sub: readonly PathSegment[]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (p: Point) => {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  };
  for (const s of sub) {
    take(s.pts[0]!);
    take(s.pts[s.pts.length - 1]!);
    if (s.pts.length > 2) for (const t of segmentExtremaT(s.pts)) take(evalSeg(s.pts, t));
  }
  return { x0, y0, x1, y1 };
}

/** A set of points that takes a point only when none it holds is within `tol`, in time independent of its size. */
function createPointSet(tol: number): (p: Point) => boolean {
  const exact = !(tol > 0 && tol < Infinity);
  const cells = new Map<number, Map<number, Point[]>>();
  const cellOf = (v: number) => (exact ? v : Math.floor(v / tol));
  const span = exact ? [0] : [-1, 0, 1];
  return (p) => {
    const cx = cellOf(p.x), cy = cellOf(p.y);
    for (const dx of span) {
      const row = cells.get(cx + dx);
      if (!row) continue;
      for (const dy of span) {
        const near = row.get(cy + dy);
        if (near?.some((q) => (exact ? q.x === p.x && q.y === p.y : Math.hypot(q.x - p.x, q.y - p.y) < tol))) return false;
      }
    }
    const row = cells.get(cx);
    if (!row) cells.set(cx, new Map([[cy, [p]]]));
    else {
      const list = row.get(cy);
      if (list) list.push(p);
      else row.set(cy, [p]);
    }
    return true;
  };
}

function linePoint(a: Point, b: Point, axis: 'x' | 'y', at: number): Point | null {
  const da = a[axis] - at, db = b[axis] - at;
  if (da === 0) return a;
  if (db === 0) return b;
  if (Math.sign(da) === Math.sign(db)) return null;
  const across = axis === 'x' ? 'y' : 'x';
  const u = Math.abs(da) <= Math.abs(db)
    ? lerp(a[across], b[across], da / (da - db))
    : lerp(b[across], a[across], db / (db - da));
  return axis === 'x' ? { x: at, y: u } : { x: u, y: at };
}

/** Only the ends of a continuous overlap are crossings, even when the run wraps around the outline. */
function centerlinePoints(sub: readonly PathSegment[], line: Seg, axis: 'x' | 'y', offer: (p: Point) => void): void {
  const at = line[0]![axis];
  const on = sub.map(({ pts }) => pts.every((p) => p[axis] === at));
  if (on.every(Boolean)) {
    const box = curveBox(sub);
    offer({ x: box.x0, y: box.y0 });
    offer({ x: box.x1, y: box.y1 });
    return;
  }
  for (const [i, { pts }] of sub.entries()) {
    if (on[i]) {
      if (!on[(i + sub.length - 1) % sub.length]) offer(pts[0]!);
      if (!on[(i + 1) % sub.length]) offer(pts[pts.length - 1]!);
    } else if (pts.length === 2) {
      const hit = linePoint(pts[0]!, pts[1]!, axis, at);
      if (hit) offer(hit);
    } else {
      for (const { x, y } of segmentCrossings(pts, line)) offer({ x, y });
    }
  }
}

/** The compass points of each closed subpath in `segs` about the center of the box its curves reach. */
export function quadrantPoints(segs: readonly PathSegment[]): Point[] {
  const out: Point[] = [];
  const subs = new Map<number, PathSegment[]>();
  for (const s of segs) {
    if (!s.closed) continue;
    const sub = subs.get(s.sub);
    if (sub) sub.push(s);
    else subs.set(s.sub, [s]);
  }
  for (const sub of subs.values()) {
    const { x0, y0, x1, y1 } = curveBox(sub);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const newPoint = createPointSet(POINT_ULPS * Number.EPSILON * Math.max(Math.abs(x0), Math.abs(x1), Math.abs(y0), Math.abs(y1)));
    const offer = (p: Point) => { if (newPoint(p)) out.push(p); };
    centerlinePoints(sub, [{ x: x0 - 1, y: cy }, { x: x1 + 1, y: cy }], 'y', offer);
    centerlinePoints(sub, [{ x: cx, y: y0 - 1 }, { x: cx, y: y1 + 1 }], 'x', offer);
  }
  return out;
}
