/** Counting how a fill's outline winds beside each piece of it. */

import type { OutlinePiece } from './boundary';
import { createBoxIndex, grownBoxes, segmentBoxes } from './nearPairs';
import { endsOf } from './outlineEdges';

/** The winding number just left of the middle of each of `pieces`, by its index, facing the way it runs. */
export function createWindings(pieces: OutlinePiece[]): (piece: number) => number {
  const n = pieces.length;
  const flat: FlatPieces = { ends: endsOf(pieces), count: Int32Array.from(pieces, (p) => p.count) };
  const near = piecesOnRay(flat.ends, Float64Array.from(pieces, (p) => Math.max(p.from.eps, p.to.eps)), n);
  return (i) => {
    const { from: p, to: q } = pieces[i];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, dx = (q.x - p.x) / len, dy = (q.y - p.y) / len;
    return windingLeft(flat, i, near(mx, my, dx, dy), mx, my, dx, dy);
  };
}

/** Below this many pieces, counting windings over all of them beats querying an index: on an Apple M2 Max the two
 *  drew level between 400 and 1,600 (2026-12-23). */
const INDEXED_FROM = 1024;

/** Pieces as flat numbers, for the winding counts that read them again and again. */
interface FlatPieces {
  /** `x0, y0, x1, y1` each. */
  ends: Float64Array;
  count: Int32Array;
}

/**
 * The indices of the pieces that a winding count from (mx, my) facing (dx, dy) can
 * read: those whose boxes, grown by their tolerance, meet the ray along the left
 * normal. The array is the same one every call.
 */
function piecesOnRay(
  ends: Float64Array, eps: Float64Array, n: number,
): (mx: number, my: number, dx: number, dy: number) => number[] {
  const hits = Array.from({ length: n }, (_v, i) => i);
  if (n < INDEXED_FROM) return () => hits;
  const index = createBoxIndex(grownBoxes(segmentBoxes(ends, n), n, eps), n);
  return (mx, my, dx, dy) => {
    hits.length = 0;
    const along = mx * dx + my * dy;
    // The ray as what lies on both sides of its line and ahead of its start, which visits unordered.
    index.queryHalfSpaces([
      { normal: [dx, dy], offset: -along },
      { normal: [-dx, -dy], offset: along },
      { normal: [-dy, dx], offset: mx * dy - my * dx },
    ], (i) => { hits.push(i); });
    return hits;
  };
}

/**
 * The winding number just left of the middle `m` of piece `own`, which runs in
 * direction `d`: counted on a ray from `m` along the left normal, not at a point
 * offset from `m`, which a sliver or spike narrower than the offset would put past
 * another piece. `own` is told by its index and every other piece by which side of
 * `m` it passes, however near, since one within the tolerance but not on `own` can
 * end elsewhere, and counting the two as one would leave a loop open there.
 * `near` indexes the pieces that ray meets.
 */
function windingLeft(
  { ends, count }: FlatPieces, own: number, near: number[], mx: number, my: number, dx: number, dy: number,
): number {
  let left = 0;
  for (let k = 0; k < near.length; k++) {
    const i = near[k], e = i * 4;
    if (i === own) continue;
    const px = ends[e] - mx, py = ends[e + 1] - my, qx = ends[e + 2] - mx, qy = ends[e + 3] - my;
    // A frame with `m` at the origin, the ray along +u and v = -d.
    const pu = px * -dy + py * dx, pv = -(px * dx + py * dy);
    const qu = qx * -dy + qy * dx, qv = -(qx * dx + qy * dy);
    const side = (qu - pu) * -pv + pu * (qv - pv);
    if (pv <= 0 && qv > 0 && side > 0) left += count[i];
    else if (qv <= 0 && pv > 0 && side < 0) left -= count[i];
  }
  return left;
}
