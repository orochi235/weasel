import type { Crossings } from './edgeCrossings';
import type { MeshEdge } from './meshOutline';

/** Boundary points closer than this fraction of their connected outline's extent coincide. */
const SAME_POINT = 2 ** -28;
const SAME_POINT_64 = 2 ** -40;

export interface LocalReach {
  widest: number;
  at: (id: number) => number;
}

export function coverageVertices(edges: readonly MeshEdge[]) {
  const xs: number[] = [], ys: number[] = [];
  const ids = new Map<number, Map<number, number>>();
  const vertex = (x: number, y: number): number => {
    let column = ids.get(x);
    if (!column) { column = new Map(); ids.set(x, column); }
    let id = column.get(y);
    if (id === undefined) { id = xs.length; column.set(y, id); xs.push(x); ys.push(y); }
    return id;
  };
  const from = edges.map((e) => vertex(e.ax, e.ay));
  const to = edges.map((e) => vertex(e.bx, e.by));
  return { xs, ys, from, to, get: (x: number, y: number) => ids.get(x)?.get(y) };
}

/** Extent and storage precision of the component each vertex or crossing belongs to. */
export function componentReach(
  { xs, ys, from, to }: ReturnType<typeof coverageVertices>, cross: Crossings,
): LocalReach {
  const size = xs.length;
  const parent = Int32Array.from(xs, (_, i) => i);
  const count = new Int32Array(size).fill(1);
  let remaining = size;
  const find = (id: number): number => {
    while (id !== parent[id]) {
      parent[id] = parent[parent[id]];
      id = parent[id];
    }
    return id;
  };
  const join = (a: number, b: number) => {
    let i = find(a), j = find(b);
    if (i === j) return;
    if (count[i] < count[j]) [i, j] = [j, i];
    parent[j] = i;
    count[i] += count[j];
    remaining--;
  };
  for (let i = 0; i < from.length; i++) join(from[i], to[i]);
  for (let i = 0; i < cross.edge.length && remaining > 1; i += 2) join(from[cross.edge[i]], from[cross.edge[i + 1]]);
  const bounds = new Map<number, { x0: number; y0: number; x1: number; y1: number; f32: boolean }>();
  for (let i = 0; i < size; i++) {
    const root = find(i), x = xs[i], y = ys[i];
    const f32 = Math.fround(x) === x && Math.fround(y) === y;
    const b = bounds.get(root);
    if (b) {
      b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x);
      b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
      b.f32 &&= f32;
    } else bounds.set(root, { x0: x, y0: y, x1: x, y1: y, f32 });
  }
  let widest = 0;
  const ranges = new Float64Array(size);
  for (const [root, b] of bounds) {
    const reach = Math.max(b.x1 - b.x0, b.y1 - b.y0) * (b.f32 ? SAME_POINT : SAME_POINT_64);
    ranges[root] = reach;
    widest = Math.max(widest, reach);
  }
  return {
    widest,
    at: remaining <= 1 ? () => widest : (id) => {
      const vertex = id < size ? id : from[cross.edge[2 * (id - size)]];
      return ranges[find(vertex)];
    },
  };
}
