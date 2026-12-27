/** Which operands cover either side of each edge of a cut arrangement, by exact-curve winding. */

import type { Edge } from './curveEdges';
import { weldOf } from './curveOverlap';
import { type CastHit, type OutlineSet, castHits, fills, standOn } from './outlineCasts';

export const reversed = (e: Edge): Edge => ({ ...e, seg: e.seg.slice().reverse(), from: e.to, to: e.from, reversed: true });

/** An edge, and which operands cover the points just to its left and its right. */
export interface CoveredEdge {
  edge: Edge;
  inL: boolean[];
  inR: boolean[];
}

/** How many times each operand's outline runs along `e`, counting a piece against it as -1. */
function runs(e: Edge, operands: number): number[] {
  const n = new Array<number>(operands).fill(0);
  n[e.operand] = 1;
  for (const { edge, sign } of e.also ?? []) n[edge.operand] += sign;
  return n;
}

/** Of `hits`, the one where `piece` itself crosses the line: the nearest on it that no other piece has taken. */
function ownHit(piece: Edge, hits: readonly CastHit[], taken: ReadonlySet<CastHit>): CastHit | null {
  let best: CastHit | null = null;
  for (const h of hits) {
    if (h.seg !== piece.source || h.t < piece.t0 || h.t > piece.t1 || taken.has(h)) continue;
    if (!best || Math.abs(h.pos) < Math.abs(best.pos)) best = h;
  }
  return best;
}

/**
 * Which operands cover either side of every edge, read off where a line square
 * to it crosses every outline: what lies past the edge's own pieces decides
 * its left, however near it lies. Null when another outline crosses among those
 * pieces, or nearer than rounding can order, and when an edge's pieces do not
 * cross the line as often as they were counted.
 */
export function coverEdges(edges: readonly Edge[], sets: readonly OutlineSet[]): CoveredEdge[] | null {
  const out: CoveredEdge[] = [];
  for (const e of edges) {
    // Cast from the source curve rather than the cut piece, whose ends were moved to their vertices.
    const from = standOn(e.source, e.t0, e.t1);
    if (!from) {
      // A curve that is all one point bounds nothing; any other piece is needed to close its loop.
      if (e.from === e.to) continue;
      return null;
    }
    const pieces = [e, ...(e.also ?? []).map(({ edge }) => edge)];
    let back = 0;
    for (const p of pieces) if (p !== e) { const w = weldOf(e, p); back = Math.max(back, w.x + w.y); }
    const hits = sets.map((s) => castHits(from, s, back));
    const own = new Set<CastHit>();
    let reach = 0;
    for (const p of pieces) {
      const h = ownHit(p, hits[p.operand], own);
      if (!h) return null;
      own.add(h);
      reach = Math.max(reach, Math.abs(h.pos));
    }
    const along = runs(e, sets.length);
    const inL: boolean[] = [], inR: boolean[] = [];
    for (let k = 0; k < sets.length; k++) {
      let left = 0, on = 0;
      for (const h of hits[k]) {
        if (own.has(h)) on += h.step;
        else if (Math.abs(h.pos) <= reach + h.noise) return null;
        else if (h.pos > 0) left += h.step;
      }
      // Going left over an outline that runs with the edge raises the winding.
      if (on !== -along[k]) return null;
      inL.push(fills(left, sets[k].fillRule));
      inR.push(fills(left + on, sets[k].fillRule));
    }
    out.push({ edge: e, inL, inR });
  }
  return out;
}
