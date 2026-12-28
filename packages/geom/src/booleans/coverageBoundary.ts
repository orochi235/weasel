/**
 * The boundary of the region a mesh's outline covers, found edge by edge.
 *
 * A wide stroke's ribbon is a pile of long, thin triangles through one small
 * region, and its outline edges cross each other there about as often as the
 * square of their count. A sweep pays for every crossing as an event and a
 * reordering; here each edge only sorts the crossings along it, keeps the
 * stretches with the region on one side and nothing on the other, and hands
 * the clipper those, which cross nothing.
 *
 * Each edge's winding is taken at its start, from a ray cast at that vertex,
 * and carried along it crossing by crossing. Two crossings closer than their
 * parameters can order only misplace the sliver between them, and the
 * boundary's points are merged at a far finer scale than float32 keeps, so
 * that sliver cannot leave a loop open.
 */
import type { Pair, Ring } from './adapter';
import type { MeshEdge } from './meshOutline';
import { crossingsOf } from './edgeCrossings';
import { leftSector, sectorFacingLeft, sectorWindings, sortRays, type Ray } from './vertexFans';
import { lerp } from '../scalar';
import { heldAsFloat32 } from './meshJunctions';

/** Boundary points nearer than this fraction of the outline's size are one point; the finer one when its
 *  coordinates are held in doubles. */
const SAME_POINT = 2 ** -28;
const SAME_POINT_64 = 2 ** -40;

/**
 * The loops bounding the nonzero region of `edges` (each edge counted `n`
 * times, its region on the left), each with the region on its left and
 * closed, or null where the pieces did not close.
 */
export function coverageBoundary(edges: readonly MeshEdge[]): Ring[] | null {
  // The rays run along the outline's shorter side, so each crosses as few of its edges as it can: an outline
  // wider than tall is mirrored across its diagonal first, every edge reversed to keep its region on its left.
  if (wide(edges)) {
    const loops = boundaryOf(edges.map((e) => ({ ax: e.by, ay: e.bx, bx: e.ay, by: e.ax, n: e.n })));
    return loops && loops.map((loop) => loop.map(([y, x]): Pair => [x, y]).reverse());
  }
  return boundaryOf(edges);
}

/** Whether `edges` span further across x than y. */
function wide(edges: readonly MeshEdge[]): boolean {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const e of edges) {
    x0 = Math.min(x0, e.ax, e.bx); x1 = Math.max(x1, e.ax, e.bx);
    y0 = Math.min(y0, e.ay, e.by); y1 = Math.max(y1, e.ay, e.by);
  }
  return x1 - x0 > y1 - y0;
}

function boundaryOf(edges: readonly MeshEdge[]): Ring[] | null {
  const xs: number[] = [], ys: number[] = [];
  const ids = new Map<number, Map<number, number>>();
  const vertex = (x: number, y: number): number => {
    let column = ids.get(x);
    if (!column) {
      column = new Map();
      ids.set(x, column);
    }
    let id = column.get(y);
    if (id === undefined) { id = xs.length; column.set(y, id); xs.push(x); ys.push(y); }
    return id;
  };
  const from = edges.map((e) => vertex(e.ax, e.ay));
  const to = edges.map((e) => vertex(e.bx, e.by));
  const vertices = xs.length;
  const start = windingsAtStart(edges, from, to, xs, ys);
  const cross = crossingsOf(edges);

  // A crossing's point is numbered past the vertices, by its pair, and placed along the first of its two edges.
  const pieces: number[] = [];
  edges.forEach((e, i) => {
    let w = start[i]!, at = from[i]!;
    const piece = (next: number): void => {
      const left = w !== 0, right = w - e.n !== 0;
      if (left !== right) pieces.push(left ? at : next, left ? next : at);
    };
    for (let k = cross.first[i]!; k < cross.first[i + 1]!; k++) {
      const c = cross.order[k]!, next = vertices + (c >> 1);
      piece(next);
      at = next;
      w += cross.step[c]!;
    }
    piece(to[i]!);
  });
  const point = (id: number): Pair => {
    if (id < vertices) return [xs[id]!, ys[id]!];
    const c = (id - vertices) * 2, e = edges[cross.edge[c]!]!, t = cross.t[c]!;
    return [lerp(e.ax, e.bx, t), lerp(e.ay, e.by, t)];
  };
  return loopsOf(pieces, point, samePointWithin(xs, ys));
}

/** How near one another two points of an outline whose coordinates are `xs` and `ys` count as one. */
export function samePointWithin(xs: readonly number[], ys: readonly number[]): number {
  return Math.max(extent(xs), extent(ys)) * (heldAsFloat32(xs) && heldAsFloat32(ys) ? SAME_POINT : SAME_POINT_64);
}

function extent(values: readonly number[]): number {
  let low = Infinity, high = -Infinity;
  for (const value of values) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  return values.length === 0 ? 0 : high - low;
}

/** The winding just left of each edge where it starts: around each vertex from the sector facing straight left,
 *  where a ray cast finds it. */
function windingsAtStart(
  edges: readonly MeshEdge[], from: readonly number[], to: readonly number[], xs: readonly number[], ys: readonly number[],
): Float64Array {
  const rays: Ray[][] = Array.from({ length: xs.length }, () => []);
  edges.forEach((e, i) => {
    const dx = e.bx - e.ax, dy = e.by - e.ay;
    rays[from[i]!]!.push({ sub: i, out: true, dx, dy, n: e.n });
    rays[to[i]!]!.push({ sub: i, out: false, dx: -dx, dy: -dy, n: e.n });
  });
  const ax = Float64Array.from(edges, (e) => e.ax), ay = Float64Array.from(edges, (e) => e.ay);
  const bx = Float64Array.from(edges, (e) => e.bx), by = Float64Array.from(edges, (e) => e.by);
  const n = Int32Array.from(edges, (e) => e.n);
  const bands = bandsOf(ay, by);
  const start = new Float64Array(edges.length);
  rays.forEach((list, v) => {
    if (!list.some((r) => r.out)) return;
    const sorted = sortRays(list);
    const sectors = sectorWindings(sorted, sectorFacingLeft(sorted), windingLeftOf(ax, ay, bx, by, n, bands, xs[v]!, ys[v]!));
    sorted.forEach((r, k) => { if (r.out) start[r.sub] = sectors[leftSector(sorted, k)]!; });
  });
  return start;
}

/** The edges in each of a stack of horizontal bands, every one whose span of y meets the band, flat
 *  (`edges` from `first[b]` to `first[b + 1]`): a ray need read only its own band's, where a scan of
 *  every edge from every vertex made the outline quadratic. */
interface Bands {
  y0: number;
  height: number;
  first: Int32Array;
  edges: Int32Array;
}

function bandsOf(ay: Float64Array, by: Float64Array): Bands {
  let lo = Infinity, hi = -Infinity, reach = 0;
  for (let j = 0; j < ay.length; j++) {
    lo = Math.min(lo, ay[j]!, by[j]!);
    hi = Math.max(hi, ay[j]!, by[j]!);
    reach += Math.abs(by[j]! - ay[j]!);
  }
  // As many bands as keep the listing within about eight entries an edge: an edge spans its share of
  // them, one more than its height over theirs.
  const count = hi > lo ? Math.max(1, Math.min(ay.length >> 2, Math.floor((7 * (hi - lo) * ay.length) / Math.max(reach, Number.MIN_VALUE)))) : 1;
  const height = hi > lo ? (hi - lo) / count : 1;
  const band = (y: number): number => Math.min(count - 1, Math.max(0, Math.floor((y - lo) / height)));
  const first = new Int32Array(count + 1);
  const each = (fn: (j: number, b: number) => void): void => {
    for (let j = 0; j < ay.length; j++) {
      const y0 = ay[j]!, y1 = by[j]!;
      // A level edge never crosses a level ray.
      if (y0 === y1) continue;
      for (let b = band(Math.min(y0, y1)), end = band(Math.max(y0, y1)); b <= end; b++) fn(j, b);
    }
  };
  each((_, b) => { first[b + 1]!++; });
  for (let b = 0; b < count; b++) first[b + 1]! += first[b]!;
  const fill = first.slice(0, count);
  const edges = new Int32Array(first[count]!);
  each((j, b) => { edges[fill[b]!++] = j; });
  return { y0: lo, height, first, edges };
}

/** The winding of the edges just left of `(x, y)`, by a ray from it straight left. */
function windingLeftOf(
  ax: Float64Array, ay: Float64Array, bx: Float64Array, by: Float64Array, n: Int32Array, bands: Bands, x: number, y: number,
): number {
  const count = bands.first.length - 1;
  const b = Math.min(count - 1, Math.max(0, Math.floor((y - bands.y0) / bands.height)));
  let w = 0;
  for (let k = bands.first[b]!; k < bands.first[b + 1]!; k++) {
    const j = bands.edges[k]!;
    const y0 = ay[j]!, y1 = by[j]!;
    if ((y0 > y) === (y1 > y)) continue;
    const x0 = ax[j]!;
    // Crossing the ray going down, toward −y, is crossing it from its right to its left.
    if (lerp(x0, bx[j]!, (y - y0) / (y1 - y0)) < x) w += y1 < y0 ? n[j]! : -n[j]!;
  }
  return w;
}

/**
 * Directed pieces, flat `from, to` pairs, chained into closed loops of
 * points once points within `near` of one another are one, or null when one
 * does not close.
 */
function loopsOf(pieces: number[], point: (id: number) => Pair, near: number): Ring[] | null {
  const merged = mergeNear(pieces, point, near);
  const next = new Map<number, number[]>();
  for (let k = 0; k < pieces.length; k += 2) {
    const a = merged.get(pieces[k]!)!, b = merged.get(pieces[k + 1]!)!;
    if (a === b) continue;
    const back = next.get(b);
    const undo = back ? back.lastIndexOf(a) : -1;
    if (undo >= 0) { back!.splice(undo, 1); continue; }
    const list = next.get(a);
    if (list) list.push(b); else next.set(a, [b]);
  }
  const fans = new Map<number, Ray[]>();
  const edges: [number, number][] = [];
  const addRay = (at: number, ray: Ray): void => {
    const rays = fans.get(at);
    if (rays) rays.push(ray);
    else fans.set(at, [ray]);
  };
  for (const [a, ends] of next) {
    const [ax, ay] = point(a);
    for (const b of ends) {
      const [bx, by] = point(b);
      const sub = edges.length;
      edges.push([a, b]);
      addRay(a, { sub, out: true, dx: bx - ax, dy: by - ay, n: 1 });
      addRay(b, { sub, out: false, dx: ax - bx, dy: ay - by, n: 1 });
    }
  }
  const successor = new Int32Array(edges.length).fill(-1);
  for (const rays of fans.values()) {
    if (rays.length > 2) sortRays(rays);
    for (let i = 0; i < rays.length; i++) {
      const incoming = rays[i]!;
      if (incoming.out) continue;
      const outgoing = rays[(i + rays.length - 1) % rays.length]!;
      if (!outgoing.out) return null;
      successor[incoming.sub] = outgoing.sub;
    }
  }
  const loops: Ring[] = [];
  for (let start = 0; start < edges.length; start++) {
    if (successor[start] < 0) continue;
    const loop: Pair[] = [];
    let edge = start;
    do {
      const nextEdge = successor[edge];
      if (nextEdge < 0) return null;
      loop.push(point(edges[edge]![0]));
      successor[edge] = -1;
      edge = nextEdge;
    } while (edge !== start);
    const straight = straightened(loop);
    if (straight.length > 3) loops.push(straight);
  }
  return loops;
}

/** As many points as are compared each with each, rather than cut into fewer. */
const FEW = 32;

/** Whether the `values` of `group` all lie within `near` of one another. */
function within(group: Int32Array, values: Float64Array, near: number): boolean {
  let low = Infinity, high = -Infinity;
  for (const k of group) {
    low = Math.min(low, values[k]!);
    high = Math.max(high, values[k]!);
  }
  return high - low <= near;
}

/** Each point of `pieces` as the least id of the points within `near` of it, through any chain of such points. */
export function mergeNear(pieces: readonly number[], point: (id: number) => Pair, near: number): Map<number, number> {
  const ids = [...new Set(pieces)];
  const xs = new Float64Array(ids.length), ys = new Float64Array(ids.length);
  ids.forEach((id, k) => { [xs[k], ys[k]] = point(id); });
  const parent = Int32Array.from(ids, (_, k) => k);
  const find = (a: number): number => {
    let r = a;
    while (parent[r] !== r) r = parent[r]!;
    parent[a] = r;
    return r;
  };
  const join = (a: number, b: number): void => {
    const ra = find(a), rb = find(b);
    if (ra === rb) return;
    // The root is the point with the least id.
    if (ids[ra]! < ids[rb]!) parent[rb] = ra; else parent[ra] = rb;
  };
  // Points either side of a gap wider than `near`, across or down, are never one, so the points are cut at the gaps
  // along each side in turn until what is left is small, or has none.
  const settle = (group: Int32Array, along: Float64Array, across: Float64Array, uncut: number): void => {
    group.sort((a, b) => along[a]! - along[b]!);
    const wide = along[group[group.length - 1]!]! - along[group[0]!]! > near;
    if (group.length > FEW && uncut < 2) {
      let from = 0;
      for (let i = 1; i <= group.length; i++) {
        if (i < group.length && along[group[i]!]! - along[group[i - 1]!]! <= near) continue;
        const whole = from === 0 && i === group.length;
        if (i - from > 1) settle(group.subarray(from, i), across, along, whole ? uncut + 1 : 0);
        from = i;
      }
      return;
    }
    if (!wide && within(group, across, near)) {
      for (let i = 1; i < group.length; i++) join(group[0]!, group[i]!);
      return;
    }
    for (let i = 0, lo = 0; i < group.length; i++) {
      const a = group[i]!;
      while (along[a]! - along[group[lo]!]! > near) lo++;
      for (let j = lo; j < i; j++) if (Math.abs(across[a]! - across[group[j]!]!) <= near) join(a, group[j]!);
    }
  };
  if (ids.length > 1) settle(Int32Array.from(ids, (_, k) => k), xs, ys, 0);
  const out = new Map<number, number>();
  for (const [k, id] of ids.entries()) out.set(id, ids[find(k)]!);
  return out;
}

/** `loop` with each point that sits exactly on the line through its neighbors, going on, left out, and closed. */
function straightened(loop: Pair[]): Ring {
  const out: Pair[] = [];
  const bends = (a: Pair, b: Pair, c: Pair): boolean => {
    const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
    return ux * vy - uy * vx !== 0 || ux * vx + uy * vy <= 0;
  };
  for (const p of loop) {
    while (out.length >= 2 && !bends(out[out.length - 2]!, out[out.length - 1]!, p)) out.pop();
    out.push(p);
  }
  // The seam: the first points against the last.
  while (out.length >= 3 && !bends(out[out.length - 2]!, out[out.length - 1]!, out[0]!)) out.pop();
  while (out.length >= 3 && !bends(out[out.length - 1]!, out[0]!, out[1]!)) out.shift();
  out.push(out[0]!);
  return out;
}
