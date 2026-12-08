/**
 * A ribbon's outline as rings, read off the pieces `expandPolyline` emits: the −n edge forward, the end
 * cap, the +n edge back, the start cap. Every piece of a ribbon (a segment's quad, a join's wedge, a cap)
 * winds the same way, and a ring is the sum of their boundaries with the edges they share canceled, so
 * its winding number at a point is how many pieces cover it. Filled nonzero, the rings are the ribbon's
 * region, self-overlaps resolved, without a union of its triangles.
 */
import type { JoinRim, Seg } from './ribbon';

/** One polyline's pieces, as `verts` holds them. */
export interface RibbonPieces {
  segs: readonly Seg[];
  /** Each segment's first vertex: its +n start, then −n start, +n end, −n end. */
  segBase: readonly number[];
  closed: boolean;
  /** Per join, where its outside runs; null going straight on. */
  joins: readonly (JoinRim | null)[];
  /** Per join, the vertex both inner corners were moved onto, or −1 where they were left apart. */
  inner: readonly number[];
  /** The rims of the start and end caps, each from +n to −n; empty for a butt cap or a closed polyline. */
  startCap: readonly number[];
  endCap: readonly number[];
}

/** The rings bounding `pieces`, each as flat x, y pairs: one for an open polyline, two for a closed one,
 *  wound counterclockwise (positive area) where they bound a single piece. */
export function ribbonRings(pieces: RibbonPieces, verts: readonly number[]): number[][] {
  if (pieces.segs.length === 0) return [];
  const negative = sideOf(pieces, verts, true);
  const positive = sideOf(pieces, verts, false);
  if (pieces.closed) return [negative, reversed(positive)];
  const ring = negative;
  for (let k = pieces.endCap.length - 1; k >= 0; k--) push(ring, verts, pieces.endCap[k]!);
  for (let k = positive.length - 2; k >= 0; k -= 2) pushPoint(ring, positive[k]!, positive[k + 1]!);
  for (const v of pieces.startCap) push(ring, verts, v);
  return [ring];
}

/** The ring of a polyline that never leaves its point: the edge vertices `left` (+n) and `left + 1`
 *  (−n), joined by the rims of the cap facing ahead and the one facing back, each from +n to −n. */
export function dotRing(left: number, ahead: readonly number[], behind: readonly number[], verts: readonly number[]): number[] {
  const ring: number[] = [];
  push(ring, verts, left + 1);
  for (let k = behind.length - 1; k >= 0; k--) push(ring, verts, behind[k]!);
  push(ring, verts, left);
  for (const v of ahead) push(ring, verts, v);
  return ring;
}

/** One edge of the ribbon walked forward: each segment's two corners on it, and at each join its outside
 *  rim, or inside the turn the joint the pieces meet at where their corners were left apart. */
function sideOf(pieces: RibbonPieces, verts: readonly number[], negative: boolean): number[] {
  const { segs, segBase, closed, joins, inner } = pieces;
  const off = negative ? 1 : 0;
  const out: number[] = [];
  for (let s = 0; s < segs.length; s++) {
    push(out, verts, segBase[s]! + off);
    push(out, verts, segBase[s]! + 2 + off);
    if (s === segs.length - 1 && !closed) break;
    const rim = joins[s];
    if (!rim) continue;
    if (rim.negative === negative) for (const v of rim.between) push(out, verts, v);
    else if (inner[s]! < 0) pushPoint(out, segs[s]!.bx, segs[s]!.by);
  }
  return out;
}

function push(out: number[], verts: readonly number[], v: number): void {
  pushPoint(out, verts[v * 2]!, verts[v * 2 + 1]!);
}

/** Append a point unless it repeats the last. */
function pushPoint(out: number[], x: number, y: number): void {
  const k = out.length;
  if (k >= 2 && out[k - 2] === x && out[k - 1] === y) return;
  out.push(x, y);
}

/** Flat x, y pairs in the opposite order. */
function reversed(points: readonly number[]): number[] {
  const out: number[] = [];
  for (let k = points.length - 2; k >= 0; k -= 2) out.push(points[k]!, points[k + 1]!);
  return out;
}
