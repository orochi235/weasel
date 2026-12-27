/** Counting how a fill's outline winds beside each piece of it. */

import type { OutlinePiece } from './boundary';
import { createBoxIndex, grownBoxes, segmentBoxes } from './nearPairs';
import { endsOf } from './outlineEdges';

/** The winding number just left of the middle of each of `pieces`, by its index, facing the way it runs. */
export function createWindings(pieces: OutlinePiece[]): (piece: number) => number {
  const flat: FlatPieces = { ends: endsOf(pieces), count: Int32Array.from(pieces, (p) => p.count) };
  const readable = createReadable(pieces, flat.ends);
  return (i) => {
    const { from: p, to: q } = pieces[i];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, dx = (q.x - p.x) / len, dy = (q.y - p.y) / len;
    let left = 0;
    readable(mx, my, dx, dy, (near) => { left += windingLeft(flat, i, near, mx, my, dx, dy); });
    return left;
  };
}

/** Calls `read` with the indices of the pieces a winding count from (mx, my) facing (dx, dy) has to read, in one
 *  array or several. */
export type Readable = (mx: number, my: number, dx: number, dy: number, read: (near: number[]) => void) => void;

/** The pieces that can wind around a point, given all of them as `ends`: those of each connected part whose box holds
 *  it, since a part is closed and so winds zero times around any point outside. */
export function createReadable(pieces: OutlinePiece[], ends: Float64Array): Readable {
  const n = pieces.length;
  const boxes = grownBoxes(segmentBoxes(ends, n), n, Float64Array.from(pieces, (p) => Math.max(p.from.eps, p.to.eps)));
  const parts = connectedParts(pieces);
  const near = parts.map((part) => piecesOnRay(part, boxes));
  if (parts.length === 1) return (mx, my, dx, dy, read) => { read(near[0](mx, my, dx, dy)); };
  const index = createBoxIndex(unionBoxes(parts, boxes), parts.length);
  return (mx, my, dx, dy, read) => {
    index.queryPoint([mx, my], (k) => { read(near[k](mx, my, dx, dy)); });
  };
}

/** The indices of `pieces` in groups joined by the nodes they share. */
function connectedParts(pieces: OutlinePiece[]): number[][] {
  const parent = new Int32Array(pieces.reduce((m, p) => Math.max(m, p.from.id, p.to.id), -1) + 1).map((_v, i) => i);
  const root = (id: number): number => {
    while (parent[id] !== id) id = parent[id] = parent[parent[id]];
    return id;
  };
  for (const { from, to } of pieces) parent[root(from.id)] = root(to.id);
  const parts = new Map<number, number[]>();
  pieces.forEach(({ from }, i) => {
    const r = root(from.id), part = parts.get(r);
    if (part) part.push(i);
    else parts.set(r, [i]);
  });
  return Array.from(parts.values());
}

/** The box around each part's `boxes`. */
function unionBoxes(parts: number[][], boxes: Float64Array): Float64Array {
  const out = new Float64Array(parts.length * 4);
  parts.forEach((part, k) => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const i of part) {
      minX = Math.min(minX, boxes[i * 4]); minY = Math.min(minY, boxes[i * 4 + 1]);
      maxX = Math.max(maxX, boxes[i * 4 + 2]); maxY = Math.max(maxY, boxes[i * 4 + 3]);
    }
    out.set([minX, minY, maxX, maxY], k * 4);
  });
  return out;
}

/** Below this many pieces in a part, counting windings over all of them beats querying an index: on an Apple M2 Max
 *  the two drew level at about 256, near the 279 pieces of a 31-point star (2026-12-27). */
const INDEXED_FROM = 256;

/** Pieces as flat numbers, for the winding counts that read them again and again. */
interface FlatPieces {
  /** `x0, y0, x1, y1` each. */
  ends: Float64Array;
  count: Int32Array;
}

/**
 * The indices of the pieces of `part` that a winding count from (mx, my) facing
 * (dx, dy) can read: those whose `boxes` meet the ray along the left normal. The
 * array is the same one every call.
 */
function piecesOnRay(part: number[], boxes: Float64Array): (mx: number, my: number, dx: number, dy: number) => number[] {
  if (part.length < INDEXED_FROM) return () => part;
  const own = new Float64Array(part.length * 4);
  part.forEach((i, k) => { own.set(boxes.subarray(i * 4, i * 4 + 4), k * 4); });
  const index = createBoxIndex(own, part.length);
  const hits: number[] = [];
  return (mx, my, dx, dy) => {
    hits.length = 0;
    const along = mx * dx + my * dy;
    // The ray as what lies on both sides of its line and ahead of its start, which visits unordered.
    index.queryHalfSpaces([
      { normal: [dx, dy], offset: -along },
      { normal: [-dx, -dy], offset: along },
      { normal: [-dy, dx], offset: mx * dy - my * dx },
    ], (k) => { hits.push(part[k]); });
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
    const pv = -(px * dx + py * dy), qv = -(qx * dx + qy * dy);
    if (pv <= 0 === qv <= 0) continue;
    const pu = px * -dy + py * dx, qu = qx * -dy + qy * dx;
    const side = (qu - pu) * -pv + pu * (qv - pv);
    if (qv > 0 && side > 0) left += count[i];
    else if (pv > 0 && side < 0) left -= count[i];
  }
  return left;
}
