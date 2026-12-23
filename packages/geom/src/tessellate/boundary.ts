/** Tracing the boundary of a fill along its cut outline, as loops with the fill on their left. */

import type { AnchorSample, FlattenedContours } from './crossings';
import { createBoxIndex, grownBoxes, segmentBoxes } from './nearPairs';
import { endsOf, keyOf, type Edge, type Node } from './outlineEdges';

export interface Piece {
  from: Node;
  to: Node;
}

/** The pieces between cuts that have fill on exactly one side, turned so it
 *  is on the left. A stretch two edges share comes out once. */
export function boundaryPieces(edges: Edge[], filledBy: (winding: number) => boolean): Piece[] {
  const out: Piece[] = [];
  const seen = new Set<string>();
  const keep = (from: Node, to: Node): void => {
    const k = `${keyOf(from)}>${keyOf(to)}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ from, to });
  };
  const flat: FlatEdges = {
    ends: endsOf(edges),
    eps: Float64Array.from(edges, (e) => Math.max(e.from.eps, e.to.eps)),
    count: Int32Array.from(edges, (e) => e.count),
  };
  const near = edgesOnRay(flat);
  for (const e of edges) {
    const stops = [e.from, ...e.cuts.sort((p, q) => p.s - q.s).map((c) => c.node), e.to];
    for (let k = 0; k + 1 < stops.length; k++) {
      const p = stops[k], q = stops[k + 1];
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      if (len === 0) continue;
      const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, dx = (q.x - p.x) / len, dy = (q.y - p.y) / len;
      const eps = Math.max(p.eps, q.eps);
      const w = windingBeside(flat, near(mx, my, dx, dy, eps), mx, my, dx, dy, eps);
      const left = filledBy(w.left), right = filledBy(w.left - w.along);
      if (left && !right) keep(p, q);
      else if (right && !left) keep(q, p);
    }
  }
  return out;
}

/** Below this many edges, counting windings over all of them beats querying an index: on an Apple M2 Max the two
 *  drew level between 400 and 1,600 (2026-12-23). */
const INDEXED_FROM = 1024;

/** Edges as flat numbers, for the winding counts that read every one of them again and again. */
interface FlatEdges {
  /** `x0, y0, x1, y1` each. */
  ends: Float64Array;
  eps: Float64Array;
  count: Int32Array;
}

/**
 * The indices of the edges that a winding count from (mx, my) facing (dx, dy) can
 * read: those whose boxes, grown by their tolerance, meet the ray along the left
 * normal. It starts `eps` behind the point, so an edge along the piece and just
 * to its right is met too. The array is the same one every call.
 */
function edgesOnRay({ ends, eps }: FlatEdges): (mx: number, my: number, dx: number, dy: number, eps: number) => number[] {
  const n = eps.length;
  const hits = Array.from({ length: n }, (_v, i) => i);
  if (n < INDEXED_FROM) return () => hits;
  const index = createBoxIndex(grownBoxes(segmentBoxes(ends, n), n, eps), n);
  return (mx, my, dx, dy, behind) => {
    hits.length = 0;
    const along = mx * dx + my * dy;
    // The ray as what lies on both sides of its line and ahead of its start, which visits unordered.
    index.queryHalfSpaces([
      { normal: [dx, dy], offset: -along },
      { normal: [-dx, -dy], offset: along },
      { normal: [-dy, dx], offset: mx * dy - my * dx + behind },
    ], (i) => { hits.push(i); });
    return hits;
  };
}

/**
 * The winding number just left of a point `m` on the outline, where it runs
 * in direction `d`, and how much it drops crossing to the right: the edges
 * lying along `d` through `m`, each +1 running with it and -1 against. Counted
 * on a ray from `m` along the left normal, not at a point offset from `m`,
 * which a sliver or spike narrower than the offset would put past another edge.
 * `near` indexes the edges that ray meets, and `pieceEps` is the tolerance of
 * the piece `m` is on; an edge lies along it within the larger of that and its own.
 */
function windingBeside(
  edges: FlatEdges, near: number[], mx: number, my: number, dx: number, dy: number, pieceEps: number,
): { left: number; along: number } {
  const { ends, eps, count } = edges;
  let left = 0, along = 0;
  for (let k = 0; k < near.length; k++) {
    const i = near[k], e = i * 4;
    const px = ends[e] - mx, py = ends[e + 1] - my, qx = ends[e + 2] - mx, qy = ends[e + 3] - my;
    // A frame with `m` at the origin, the ray along +u and v = -d.
    const pu = px * -dy + py * dx, pv = -(px * dx + py * dy);
    const qu = qx * -dy + qy * dx, qv = -(qx * dx + qy * dy);
    const within = Math.max(pieceEps, eps[i]);
    if (Math.abs(pu) <= within && Math.abs(qu) <= within) {
      if (Math.min(pv, qv) < 0 && Math.max(pv, qv) > 0) along += qv < pv ? count[i] : -count[i];
      continue;
    }
    const side = (qu - pu) * -pv + pu * (qv - pv);
    if (pv <= 0 && qv > 0 && side > 0) left += count[i];
    else if (qv <= 0 && pv > 0 && side < 0) left -= count[i];
  }
  return { left, along };
}

/** Join pieces end to start into closed loops, each as its pieces in order. Where a node has several ways
 *  on, take the sharpest left turn, which keeps to the face being traced. */
export function chainLoops(pieces: Piece[]): { loops: Piece[][]; complete: boolean } {
  const outgoing = new Map<string, Piece[]>();
  for (const p of pieces) {
    const k = keyOf(p.from);
    const list = outgoing.get(k);
    if (list) list.push(p);
    else outgoing.set(k, [p]);
  }
  const used = new Set<Piece>();
  const loops: Piece[][] = [];
  let complete = true;
  for (const first of pieces) {
    if (used.has(first)) continue;
    used.add(first);
    const loop: Piece[] = [first];
    const startKey = keyOf(first.from);
    let cur = first;
    while (keyOf(cur.to) !== startKey) {
      const next = sharpestLeft(cur, (outgoing.get(keyOf(cur.to)) ?? []).filter((p) => !used.has(p)));
      if (!next) break;
      used.add(next);
      loop.push(next);
      cur = next;
    }
    if (keyOf(cur.to) !== startKey) complete = false;
    else if (loop.length >= 3) loops.push(loop);
  }
  return { loops, complete };
}

function sharpestLeft(into: Piece, options: Piece[]): Piece | undefined {
  const ix = into.to.x - into.from.x, iy = into.to.y - into.from.y;
  let best: Piece | undefined;
  let bestTurn = -Infinity;
  for (const p of options) {
    const ox = p.to.x - p.from.x, oy = p.to.y - p.from.y;
    const turn = Math.atan2(ix * oy - iy * ox, ix * ox + iy * oy);
    if (turn > bestTurn) {
      bestTurn = turn;
      best = p;
    }
  }
  return best;
}

export function loopsToContours(loops: Piece[][]): FlattenedContours {
  const out: FlattenedContours = { coords: [], contourStarts: [], anchorA: [], anchorB: [], anchorT: [] };
  const arriving = new Map<number, AnchorSample>();
  for (const loop of loops) {
    out.contourStarts.push(out.coords.length / 2);
    loop.forEach(({ from: n }, i) => {
      const end = loop[(i || loop.length) - 1].to;
      if (!sameSample(end, n)) arriving.set(out.coords.length / 2, { a: end.a, b: end.b, t: end.t });
      out.coords.push(n.x, n.y);
      out.anchorA.push(n.a);
      out.anchorB.push(n.b);
      out.anchorT.push(n.t);
    });
  }
  if (arriving.size > 0) out.arriving = arriving;
  return out;
}

const sameSample = (p: AnchorSample, q: AnchorSample): boolean => p.a === q.a && p.b === q.b && p.t === q.t;
