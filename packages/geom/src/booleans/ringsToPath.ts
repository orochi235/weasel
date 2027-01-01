/**
 * The region a set of rings covers under the nonzero rule, as one path: what
 * turns a stroke's outline rings, which overlap themselves wherever the stroke
 * does, into the region its ink covers.
 */
import { clipper } from './clipper';
import { multiPolygonToPath, ringsAsDrawn, type Pair } from './adapter';
import { bridge, type MeshEdge } from './meshOutline';
import { coverageBoundary, mergeNear } from './coverageBoundary';
import { componentReach, coverageVertices } from './coverageReach';
import { crossingsOf } from './edgeCrossings';
import { heldAsFloat32, onEdgeWithin, vertexTree, verticesNear } from './meshJunctions';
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
  // Edges that run along one another, as the sides of overlapping rectangles in a row do, have a winding that changes
  // partway without a crossing, so their pieces do not close until each is split where another's end touches it.
  // So do the sides of a shape too thin to tell apart, until its points are welded and they cancel.
  const loops = coverageBoundary(edges);
  if (loops !== null) return ringsAsDrawn(loops);
  const joined = touching(welded(rings, edges));
  const again = coverageBoundary(ringEdges(joined));
  if (again !== null) return ringsAsDrawn(again);
  const closed = joined.filter((ring) => ring.length >= 6).map(pairsOf);
  return multiPolygonToPath(closed.length === 0 ? [] : clipper.union([[bridge(closed)]]));
}

/** `rings` with the points `coverageBoundary` would take for one made one. */
function welded(rings: readonly ArrayLike<number>[], edges: readonly MeshEdge[]): number[][] {
  const xs: number[] = [], ys: number[] = [];
  for (const ring of rings) for (let k = 0; k + 1 < ring.length; k += 2) { xs.push(ring[k]!); ys.push(ring[k + 1]!); }
  const vertices = coverageVertices(edges);
  const reach = componentReach(vertices, crossingsOf(edges));
  const to = mergeNear(xs.map((_, i) => i), (i): Pair => [xs[i]!, ys[i]!], {
    widest: reach.widest,
    at: (i) => {
      const id = vertices.get(xs[i]!, ys[i]!);
      return id === undefined ? 0 : reach.at(id);
    },
  });
  let next = 0;
  return rings.map((ring) => {
    const out: number[] = [];
    for (let k = 0; k + 1 < ring.length; k += 2) {
      const i = to.get(next++)!;
      out.push(xs[i]!, ys[i]!);
    }
    return out;
  });
}

/** `rings` with every vertex that lies on another edge put into it. */
function touching(rings: readonly ArrayLike<number>[]): number[][] {
  const flat: number[] = [];
  for (const ring of rings) for (let k = 0; k < ring.length; k++) flat.push(ring[k]!);
  const seen = new Set<string>();
  const ids: number[] = [];
  for (let i = 0; i * 2 < flat.length; i++) {
    const key = `${flat[i * 2]},${flat[i * 2 + 1]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    ids.push(i);
  }
  const tree = vertexTree(flat, ids);
  const f32 = heldAsFloat32(flat);
  return rings.map((ring) => {
    const out: number[] = [];
    const n = ring.length >> 1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const px = ring[i * 2]!, py = ring[i * 2 + 1]!, dx = ring[j * 2]! - px, dy = ring[j * 2 + 1]! - py;
      out.push(px, py);
      const hits: { v: number; t: number }[] = [];
      verticesNear(tree, flat, px, py, dx, dy, onEdgeWithin(px, py, dx, dy, f32), (v, t) => { hits.push({ v, t }); });
      hits.sort((a, b) => a.t - b.t);
      for (const { v } of hits) out.push(flat[v * 2]!, flat[v * 2 + 1]!);
    }
    return out;
  });
}

/** Every ring's edges, an edge and its reverse canceling, counted with their direction. */
function ringEdges(rings: readonly ArrayLike<number>[]): MeshEdge[] {
  const ids = new Map<number, Map<number, number>>();
  let points = 0;
  const idOf = (x: number, y: number): number => {
    let column = ids.get(x);
    if (!column) {
      column = new Map();
      ids.set(x, column);
    }
    let id = column.get(y);
    if (id === undefined) {
      id = points++;
      column.set(y, id);
    }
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
