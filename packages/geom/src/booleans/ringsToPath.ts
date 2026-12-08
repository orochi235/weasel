/**
 * The region a set of rings covers under the nonzero rule, as one path: what
 * turns a stroke's outline rings, which overlap themselves wherever the stroke
 * does, into the region its ink covers.
 */
import { clipper } from './clipper';
import { multiPolygonToPath, type Pair } from './adapter';
import { bridge, type MeshEdge } from './meshOutline';
import { coverageBoundary } from './coverageBoundary';
import type { PolygonPath } from '../path';

/**
 * Union `rings` (each flat x, y pairs, closed implicitly) under the nonzero
 * rule into canonical, non-overlapping rings: a point is in the result where
 * the rings wind round it a nonzero number of times, either way. The result
 * holds only M/L/Z.
 */
export function ringsToPath(rings: readonly ArrayLike<number>[]): PolygonPath {
  const edges = ringEdges(rings);
  if (edges.length === 0) return multiPolygonToPath([]);
  const loops = coverageBoundary(edges);
  if (loops !== null) return multiPolygonToPath(loops.map((loop) => [loop]));
  const closed = rings.filter((ring) => ring.length >= 6).map(pairsOf);
  return multiPolygonToPath(closed.length === 0 ? [] : clipper.union([[bridge(closed)]]));
}

/** Every ring's edges, an edge and its reverse canceling, counted with their direction. */
function ringEdges(rings: readonly ArrayLike<number>[]): MeshEdge[] {
  const ids = new Map<number, Map<number, number>>();
  let points = 0;
  const idOf = (x: number, y: number): number => {
    let column = ids.get(x);
    if (!column) ids.set(x, column = new Map());
    let id = column.get(y);
    if (id === undefined) column.set(y, id = points++);
    return id;
  };
  // Keyed by the edge's ends, lower id first; its count is positive running from the lower id.
  const edges = new Map<number, MeshEdge>();
  const SPAN = 2 ** 26;
  for (const ring of rings) {
    const n = ring.length >> 1;
    if (n < 3) continue;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = ring[i * 2]!, ay = ring[i * 2 + 1]!, bx = ring[j * 2]!, by = ring[j * 2 + 1]!;
      const a = idOf(ax, ay), b = idOf(bx, by);
      if (a === b) continue;
      const key = a < b ? a * SPAN + b : b * SPAN + a;
      const e = edges.get(key);
      const step = a < b ? 1 : -1;
      if (e) e.n += step;
      else edges.set(key, a < b ? { ax, ay, bx, by, n: 1 } : { ax: bx, ay: by, bx: ax, by: ay, n: -1 });
    }
  }
  const out: MeshEdge[] = [];
  for (const e of edges.values()) {
    if (e.n > 0) out.push(e);
    else if (e.n < 0) out.push({ ax: e.bx, ay: e.by, bx: e.ax, by: e.ay, n: -e.n });
  }
  return out;
}

function pairsOf(ring: ArrayLike<number>): Pair[] {
  const out: Pair[] = [];
  for (let k = 0; k + 1 < ring.length; k += 2) out.push([ring[k]!, ring[k + 1]!]);
  return out;
}
