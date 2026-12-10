/**
 * A path's outline walked as straight segments, in pen order: what
 * `strokeHitTest` tests each capsule of, whole or limited to a span.
 */
import type { CurvePosition, CurveSpan } from './along/curvePosition';
import { pathLengthTable } from './along/pathTable';
import { DEFAULT_FLATTEN_TOLERANCE } from './flatten';
import type { Path, PolygonPath, RectPath } from './path';
import { flatRuns } from './pathSubpaths';
import { originOf } from './paths/pathOrigin';
import { polylineAtCurve, type PolylinePlace } from './tessellate/atCurve';
import { extractPolylines } from './tessellate/polyline';
import { lerp } from './scalar';

/** Visits one segment; answering true ends the walk. */
export type SegmentVisit = (ax: number, ay: number, bx: number, by: number) => boolean;

/**
 * Does `visit` answer true for any outline segment — every edge of a rect,
 * closing edges of closed subpaths included? With `span`, only the stretch
 * between those curve positions counts, ended on the exact points there
 * however coarsely the outline is flattened: subpaths in authored order, each
 * from its first point, a closed one's closing edge last.
 */
export function someSegment(
  path: Path, tolerance: number | undefined, span: CurveSpan | undefined, visit: SegmentVisit,
): boolean {
  if (path.kind === 'rect') return someRectEdge(path, span, visit);
  if (!span) return someFlatEdge(path, tolerance, visit);
  const o = originOf(path);
  const polylines = extractPolylines(path, { flattenTolerance: tolerance ?? DEFAULT_FLATTEN_TOLERANCE });
  const { runs } = pathLengthTable(path);
  for (let r = Math.max(span.from.run, 0); r <= Math.min(span.to.run, polylines.length - 1); r++) {
    const pl = polylines[r];
    const place = (at: CurvePosition): PolylinePlace => polylineAtCurve(pl, at.segment, at.t, runs[r]);
    const head = r === span.from.run ? place(span.from) : null;
    const tail = r === span.to.run ? place(span.to) : null;
    const from = head?.length ?? 0;
    const to = tail?.length ?? Infinity;
    if (!(from < to)) {
      // Both ends can project onto one point of a coarse flattening while the curve's own ends still differ.
      if (head && tail && before(span.from, span.to) && visit(head.x + o.x, head.y + o.y, tail.x + o.x, tail.y + o.y)) {
        return true;
      }
      continue;
    }
    const p = pl.points;
    const n = p.length / 2;
    const end = pl.closed && n >= 2 ? n : n - 1;
    let s = 0;
    for (let i = 0; i < end; i++) {
      const j = (i + 1) % n;
      const ax = p[i * 2], ay = p[i * 2 + 1];
      const bx = p[j * 2], by = p[j * 2 + 1];
      const s0 = s;
      s += Math.hypot(bx - ax, by - ay);
      if (head && s <= from) continue;
      if (tail && s0 >= to) break;
      const [x0, y0] = head && s0 < from ? [head.x, head.y] : [ax, ay];
      const [x1, y1] = tail && s > to ? [tail.x, tail.y] : [bx, by];
      if (visit(x0 + o.x, y0 + o.y, x1 + o.x, y1 + o.y)) return true;
    }
  }
  return false;
}

/** Whether `a` comes before `b` within one run. */
const before = (a: CurvePosition, b: CurvePosition): boolean =>
  a.segment < b.segment || (a.segment === b.segment && a.t < b.t);

/** {@link someSegment} untrimmed, over the cached flattening, which skips the anchor bookkeeping a span needs. */
function someFlatEdge(path: PolygonPath, tolerance: number | undefined, visit: SegmentVisit): boolean {
  for (const { coords: sub, closed } of flatRuns(path, tolerance ?? DEFAULT_FLATTEN_TOLERANCE)) {
    const n = sub.length;
    const last = closed ? n : n - 2;
    for (let i = 0; i < last; i += 2) {
      const j = (i + 2) % n;
      if (visit(sub[i], sub[i + 1], sub[j], sub[j + 1])) return true;
    }
  }
  return false;
}

/** {@link someSegment} for a rect, in `rectToContour`'s order: from the
 *  top-left corner along the top edge, the left edge closing it. */
function someRectEdge(rect: RectPath, span: CurveSpan | undefined, visit: SegmentVisit): boolean {
  const { x, y, width: w, height: h } = rect;
  const cx = [x, x + w, x + w, x];
  const cy = [y, y, y + h, y + h];
  const lo = span ? span.from : { run: 0, segment: 0, t: 0 };
  const hi = span ? span.to : { run: 0, segment: 3, t: 1 };
  if (lo.run !== 0 || hi.run !== 0) return false;
  for (let i = Math.max(lo.segment, 0); i <= Math.min(hi.segment, 3); i++) {
    const j = (i + 1) & 3;
    const t0 = i === lo.segment ? lo.t : 0;
    const t1 = i === hi.segment ? hi.t : 1;
    // A stretch of no length, such as a span that ends on a corner where the next edge starts, draws nothing.
    if (!(t1 > t0)) continue;
    const at = (f: number): [number, number] => [lerp(cx[i], cx[j], f), lerp(cy[i], cy[j], f)];
    if (visit(...at(t0), ...at(t1))) return true;
  }
  return false;
}
