/**
 * The points a constraint solve reads, and the coordinate vector it works in:
 * anchors, then each anchor's handles as offsets from it (see `ResidualSpace`).
 */

import { handleAt, spaceSize } from './residuals';
import { constraintAnchors, constraintFits, type PathConstraint } from './types';

/** The spacing of float32 values over their magnitude: how far apart storing a coordinate in a path's `Float32Array` can round two. */
export const FLOAT32_EPSILON = 2 ** -23;

/** An anchor the solver reads and writes, with its handles where it has them. */
export interface ConstraintPoint {
  x: number;
  y: number;
  inHandle?: { x: number; y: number };
  outHandle?: { x: number; y: number };
}

/** One handle of an anchor. */
export interface HandleRef {
  anchor: number;
  side: 'in' | 'out';
}

const finite = (h: { x: number; y: number } | undefined) => !h || (Number.isFinite(h.x) && Number.isFinite(h.y));

/**
 * Whether `c` can be solved over `points`: every anchor it names exists and
 * sits at finite coordinates, handles included, a `length` is finite and not
 * negative, and a `tangent` anchor has both handles.
 */
export function constraintApplies(c: PathConstraint, points: readonly ConstraintPoint[]): boolean {
  if (!constraintFits(c, points.length)) return false;
  if (c.kind === 'length' && !(Number.isFinite(c.length) && c.length >= 0)) return false;
  const placed = (p: ConstraintPoint | undefined) => !!p && finite(p) && finite(p.inHandle) && finite(p.outHandle);
  if (!constraintAnchors(c).every((i) => placed(points[i]))) return false;
  if (c.kind !== 'tangent') return true;
  const a = points[c.anchor];
  return !!a.inHandle && !!a.outHandle;
}

/** `points` as a coordinate vector, each anchor at `at(i)` — its reference, say — and its handles riding with it. */
export function pack(points: readonly ConstraintPoint[], at: (i: number) => ConstraintPoint = (i) => points[i]): Float64Array {
  const n = points.length;
  const x = new Float64Array(spaceSize(n));
  points.forEach((p, i) => {
    const place = at(i);
    x[2 * i] = place.x;
    x[2 * i + 1] = place.y;
    const h = handleAt(n, i);
    if (p.inHandle) {
      x[h] = p.inHandle.x - p.x;
      x[h + 1] = p.inHandle.y - p.y;
    }
    if (p.outHandle) {
      x[h + 2] = p.outHandle.x - p.x;
      x[h + 3] = p.outHandle.y - p.y;
    }
  });
  return x;
}

/**
 * The points `x` holds, each with the handles its counterpart in `like` has.
 * A handle whose anchor and offset `x` leaves as `pack` wrote them comes back
 * exactly, though the offset's round trip need not.
 */
export function unpack(x: Float64Array, like: readonly ConstraintPoint[]): ConstraintPoint[] {
  const n = like.length;
  const coordinate = (anchor: number, offset: number, was: number, wasAnchor: number) =>
    (anchor === wasAnchor && offset === was - wasAnchor ? was : anchor + offset);
  const handle = (p: ConstraintPoint, h: { x: number; y: number }, out: ConstraintPoint, at: number) =>
    ({ x: coordinate(out.x, x[at], h.x, p.x), y: coordinate(out.y, x[at + 1], h.y, p.y) });
  return like.map((p, i) => {
    const out: ConstraintPoint = { x: x[2 * i], y: x[2 * i + 1] };
    const h = handleAt(n, i);
    if (p.inHandle) out.inHandle = handle(p, p.inHandle, out, h);
    if (p.outHandle) out.outHandle = handle(p, p.outHandle, out, h + 2);
    return out;
  });
}
