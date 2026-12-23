/** The quadrant snap targets of a path: where each closed subpath crosses the lines through its center. */

import type { Point } from '../paths/cubicMath';
import { evalSeg, type Seg } from '../booleans/contourSegments';
import { segmentCrossings } from '../intersect/segmentIntersections';
import { placeOnSubpath, SAME_STOP } from '../intersect/pathCrossings';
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
    for (const t of segmentExtremaT(s.pts)) take(evalSeg(s.pts, t));
  }
  return { x0, y0, x1, y1 };
}

/** A set of points that takes a point only when none it holds is within `tol`, in time independent of its size. */
function createPointSet(tol: number): (p: Point) => boolean {
  const exact = !(tol > 0 && tol < Infinity);
  const cells = new Map<string, Point[]>();
  const cellOf = (v: number) => (exact ? v : Math.floor(v / tol));
  return (p) => {
    const cx = cellOf(p.x), cy = cellOf(p.y);
    const span = exact ? [0] : [-1, 0, 1];
    for (const dx of span) {
      for (const dy of span) {
        const near = cells.get(`${cx + dx},${cy + dy}`);
        if (near?.some((q) => (exact ? q.x === p.x && q.y === p.y : Math.hypot(q.x - p.x, q.y - p.y) < tol))) return false;
      }
    }
    const key = `${cx},${cy}`;
    const list = cells.get(key);
    if (list) list.push(p);
    else cells.set(key, [p]);
    return true;
  };
}

/** A set of places on one subpath, taking each once: a joint is one place, whichever of its two segments names it. */
function createPlaceSet(): (seg: PathSegment, t: number) => boolean {
  const byIndex = new Map<number, number[]>();
  return (seg, at) => {
    const { index, t } = placeOnSubpath(seg, at);
    const held = byIndex.get(index);
    if (held?.some((u) => Math.abs(u - t) < SAME_STOP)) return false;
    if (held) held.push(t);
    else byIndex.set(index, [t]);
    return true;
  };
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
    const newPlace = createPlaceSet();
    // Two places can still be one point, where the subpath crosses itself or doubles back.
    const newPoint = createPointSet(POINT_ULPS * Number.EPSILON * Math.max(Math.abs(x0), Math.abs(x1), Math.abs(y0), Math.abs(y1)));
    const across: Seg[] = [[{ x: x0 - 1, y: cy }, { x: x1 + 1, y: cy }], [{ x: cx, y: y0 - 1 }, { x: cx, y: y1 + 1 }]];
    for (const line of across) {
      for (const s of sub) {
        for (const h of segmentCrossings(s.pts, line)) {
          const p = { x: h.x, y: h.y };
          if (newPlace(s, h.ta) && newPoint(p)) out.push(p);
        }
      }
    }
  }
  return out;
}
