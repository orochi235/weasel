/** Tracing the boundary of a fill along its cut outline, as loops with the fill on their left. */

import type { AnchorSample, FlattenedContours } from './crossings';
import type { Edge, Node } from './outlineEdges';
import { createWindings } from './windings';

export interface Piece {
  from: Node;
  to: Node;
}

/** A stretch of the outline from one node to the next. */
export interface OutlinePiece extends Piece {
  /** How many edges run along it, each running the other way counted as -1. */
  count: number;
}

/** What welded `edges` come to between their cuts: each stretch once, with the first edge's nodes there, however many
 *  run along it, and none where they cancel out. What a boundary is traced along is also what winds around it, so the
 *  pieces that bound the fill close into loops. */
export function outlinePieces(edges: Edge[]): OutlinePiece[] {
  const pieces = new Map<string, OutlinePiece>();
  for (const e of edges) {
    const stops = [e.from, ...e.cuts.sort((p, q) => p.s - q.s).map((c) => c.node), e.to];
    for (let k = 0; k + 1 < stops.length; k++) {
      const from = stops[k], to = stops[k + 1];
      if (from.id === to.id) continue;
      const key = from.id < to.id ? `${from.id},${to.id}` : `${to.id},${from.id}`;
      const same = pieces.get(key);
      if (same) same.count += same.from.id === from.id ? e.count : -e.count;
      else pieces.set(key, { from, to, count: e.count });
    }
  }
  return Array.from(pieces.values()).filter((p) => p.count !== 0);
}

/** The pieces that have fill on exactly one side, turned so it is on the left. */
export function boundaryPieces(pieces: OutlinePiece[], filledBy: (winding: number) => boolean): Piece[] {
  const out: Piece[] = [];
  const windingLeft = createWindings(pieces);
  pieces.forEach(({ from, to, count }, i) => {
    const winding = windingLeft(i);
    const left = filledBy(winding), right = filledBy(winding - count);
    if (left && !right) out.push({ from, to });
    else if (right && !left) out.push({ from: to, to: from });
  });
  return out;
}

/** Join pieces end to start into closed loops, each as its pieces in order. Where a node has several ways
 *  on, take the sharpest left turn, which keeps to the face being traced. */
export function chainLoops(pieces: Piece[]): { loops: Piece[][]; complete: boolean } {
  const outgoing = new Map<number, Piece[]>();
  for (const p of pieces) {
    const k = p.from.id;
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
    const startId = first.from.id;
    let cur = first;
    while (cur.to.id !== startId) {
      const next = sharpestLeft(cur, (outgoing.get(cur.to.id) ?? []).filter((p) => !used.has(p)));
      if (!next) break;
      used.add(next);
      loop.push(next);
      cur = next;
    }
    if (cur.to.id !== startId) complete = false;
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
