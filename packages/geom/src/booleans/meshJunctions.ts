/**
 * Closing a mesh's T-junctions before its triangles are unioned. A stroke
 * ribbon puts vertices partway along its neighbors' edges (a join's pivot on
 * a segment's end), and stored as float32 they land a hair to one side. The
 * union then sees two edges that nearly meet instead of one shared edge, and
 * keeps the crack or overlap between them as slivers.
 */
import type { Ring } from './adapter';

const ON_EDGE_64 = 2 ** -40;

/** The spacing of float32 values at magnitude `m`. */
const ulp32 = (m: number): number => 2 ** (Math.floor(Math.log2(Math.max(m, 2 ** -126))) - 23);

/** Whether every coordinate is a float32 value, and so may carry float32's rounding. */
export function heldAsFloat32(values: ArrayLike<number>): boolean {
  if (values instanceof Float32Array) return true;
  for (let i = 0; i < values.length; i++) if (Math.fround(values[i]) !== values[i]) return false;
  return true;
}

/** Vertices a tree node holds before it splits. */
const LEAF = 8;

/** A box of vertices, split in four once it holds more than `LEAF`. A wide stroke's pivots crowd one small spot
 *  that its longest edges all pass, so a uniform grid's cell there holds most of the mesh. */
export interface VertexTree {
  x0: number; y0: number; x1: number; y1: number;
  ids: number[] | null;
  kids: VertexTree[] | null;
}

function build(vertices: ArrayLike<number>, ids: number[], x0: number, y0: number, x1: number, y1: number, depth: number): VertexTree {
  if (ids.length <= LEAF || depth >= 40) return { x0, y0, x1, y1, ids, kids: null };
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const parts: number[][] = [[], [], [], []];
  for (const i of ids) parts[(vertices[i * 2] >= mx ? 1 : 0) + (vertices[i * 2 + 1] >= my ? 2 : 0)]!.push(i);
  const boxes = [[x0, y0, mx, my], [mx, y0, x1, my], [x0, my, mx, y1], [mx, my, x1, y1]];
  return { x0, y0, x1, y1, ids: null, kids: parts.map((p, k) => build(vertices, p, ...(boxes[k] as [number, number, number, number]), depth + 1)) };
}

/** Whether the box of `n`, grown by `eps`, meets the segment from `(px, py)` along `(dx, dy)`. */
function meets(n: VertexTree, px: number, py: number, dx: number, dy: number, len: number, eps: number): boolean {
  const x0 = n.x0 - eps, y0 = n.y0 - eps, x1 = n.x1 + eps, y1 = n.y1 + eps;
  if (Math.max(px, px + dx) < x0 || Math.min(px, px + dx) > x1 || Math.max(py, py + dy) < y0 || Math.min(py, py + dy) > y1) return false;
  // The box's corners on both sides of the segment's line, or within rounding of it.
  let pos = false, neg = false;
  for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]] as const) {
    const side = (dx * (cy - py) - dy * (cx - px)) / len;
    if (side >= -eps) pos = true;
    if (side <= eps) neg = true;
  }
  return pos && neg;
}

/** The vertices `ids` name, as a tree `verticesNear` reads. */
export function vertexTree(vertices: ArrayLike<number>, ids: number[]): VertexTree {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const i of ids) {
    const x = vertices[i * 2], y = vertices[i * 2 + 1];
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  return build(vertices, ids, minX, minY, maxX, maxY, 0);
}

/** A conservative search radius for vertices along the edge. */
function edgeReach(px: number, py: number, dx: number, dy: number, f32: boolean): number {
  const mx = Math.max(Math.abs(px), Math.abs(px + dx));
  const my = Math.max(Math.abs(py), Math.abs(py + dy));
  if (!f32) return Math.max(mx, my) * ON_EDGE_64;
  if (dx === 0 || dy === 0) return 0;
  return (ulp32(mx) * Math.abs(dy) + ulp32(my) * Math.abs(dx)) / Math.hypot(dx, dy);
}

/** Test projected rounding at the vertex, interpolating each endpoint's half-step. */
function edgeHit(
  px: number, py: number, dx: number, dy: number, len: number, f32: boolean, reach: number,
): (x: number, y: number, t: number) => boolean {
  if (!f32 || dx === 0 || dy === 0) return (x, y) => {
    const gap = Math.abs((x - px) * dy - (y - py) * dx);
    return gap === 0 || gap < reach * len;
  };
  const x0 = ulp32(Math.abs(px)), x1 = ulp32(Math.abs(px + dx));
  const y0 = ulp32(Math.abs(py)), y1 = ulp32(Math.abs(py + dy));
  return (x, y, t) => {
    const gap = Math.abs((x - px) * dy - (y - py) * dx);
    if (gap === 0) return true;
    const a = Math.abs(1 - t), b = Math.abs(t);
    const sx = ulp32(Math.abs(x)) + a * x0 + b * x1;
    const sy = ulp32(Math.abs(y)) + a * y0 + b * y1;
    return 2 * gap < sx * Math.abs(dy) + sy * Math.abs(dx);
  };
}

/** Calls `hit` for each vertex of `tree` within rounding of the segment from `(px, py)` along `(dx, dy)` and more than
 *  the search radius from its ends, with its parameter along the segment. */
export function verticesNear(
  tree: VertexTree, vertices: ArrayLike<number>, px: number, py: number, dx: number, dy: number, f32: boolean,
  hit: (i: number, t: number, onEdge: (x: number, y: number, t: number) => boolean) => void,
): void {
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return;
  const len = Math.sqrt(len2);
  const eps = edgeReach(px, py, dx, dy, f32);
  const onEdge = edgeHit(px, py, dx, dy, len, f32, eps);
  const visit = (node: VertexTree): void => {
    if (!meets(node, px, py, dx, dy, len, eps)) return;
    if (node.kids) { for (const kid of node.kids) visit(kid); return; }
    for (const i of node.ids!) {
      const x = vertices[i * 2], y = vertices[i * 2 + 1];
      const vx = x - px, vy = y - py;
      const t = (vx * dx + vy * dy) / len2;
      if (t * len <= eps || (1 - t) * len <= eps) continue;
      if (onEdge(x, y, t)) hit(i, t, onEdge);
    }
  };
  visit(tree);
}

/**
 * Each triangle of the mesh as a closed ring, with vertices from overlapping neighboring
 * edges inserted so that neighbors share their edge points exactly. `triangles` holds three vertex indices
 * per triangle, into `vertices` as x, y pairs.
 */
export function junctionRings(vertices: ArrayLike<number>, triangles: readonly number[]): Ring[] {
  const neighbors = new Map<number, Set<number>>();
  for (let i = 0; i < triangles.length; i += 3) {
    const face = triangles.slice(i, i + 3);
    for (const vertex of face) {
      const adjacent = neighbors.get(vertex) ?? new Set<number>();
      for (const other of face) if (other !== vertex) adjacent.add(other);
      neighbors.set(vertex, adjacent);
    }
  }
  const used = [...neighbors.keys()];
  const f32 = vertices instanceof Float32Array || used.every((i) => {
    const x = vertices[2 * i], y = vertices[2 * i + 1];
    return Math.fround(x) === x && Math.fround(y) === y;
  });
  const root = vertexTree(vertices, used);

  /** The vertices other than `r` lying on the edge from `p` to `q`, in order along it. */
  const onEdge = (p: number, q: number, r: number): number[] => {
    const px = vertices[p * 2], py = vertices[p * 2 + 1];
    const dx = vertices[q * 2] - px, dy = vertices[q * 2 + 1] - py;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return [];
    const hits: { i: number; t: number }[] = [];
    verticesNear(root, vertices, px, py, dx, dy, f32, (i, t, onEdge) => {
      if (i === r) return;
      for (const j of neighbors.get(i)!) {
        const x = vertices[j * 2], y = vertices[j * 2 + 1];
        const along = ((x - px) * dx + (y - py) * dy) / len2;
        if (along !== t && onEdge(x, y, along)) {
          hits.push({ i, t });
          break;
        }
      }
    });
    return hits.sort((a, b) => a.t - b.t).map((h) => h.i);
  };

  const rings: Ring[] = [];
  for (let k = 0; k + 2 < triangles.length; k += 3) {
    const ring: Ring = [];
    for (let e = 0; e < 3; e++) {
      const p = triangles[k + e], q = triangles[k + ((e + 1) % 3)];
      for (const i of [p, ...onEdge(p, q, triangles[k + ((e + 2) % 3)])]) ring.push([vertices[i * 2], vertices[i * 2 + 1]]);
    }
    ring.push(ring[0]);
    rings.push(ring);
  }
  return rings;
}
