/**
 * A point's place in a triangle mesh, as the triangle holding it and its
 * barycentric weights there, so the point can follow the triangle when the
 * mesh deforms. A point outside every triangle follows the outline edges
 * nearest it, each extended past itself.
 */
import type { ArapMesh } from './arap';
import { pointSegmentDistance, segmentT } from '../points2';
import { createBoxIndex, grownBoxes, segmentBoxes } from '../tessellate/nearPairs';

/** A triangle, a point's weights on its three corners, and how much of the point it carries. */
export interface MeshSpot {
  tri: number;
  w0: number;
  w1: number;
  w2: number;
  /** This spot's part of the point; a point's spots' shares sum to 1. */
  share: number;
  /** For a point off the triangle, the weights of the closest point on its edge. */
  boundary?: [number, number, number];
}

/** The spots of each point of the plane, nearest first: one on the mesh, several off it, none for an empty mesh. */
export type MeshLocator = (x: number, y: number) => readonly MeshSpot[];

const EPS = 1e-9;

/** How many times as far as the nearest outline edge another may be and still carry some of a point off the mesh. */
const REACH = 4;

function weights(V: Float64Array, T: Uint32Array, t: number, x: number, y: number): MeshSpot | null {
  const a = T[3 * t], b = T[3 * t + 1], c = T[3 * t + 2];
  const ax = V[2 * a], ay = V[2 * a + 1];
  const bx = V[2 * b] - ax, by = V[2 * b + 1] - ay;
  const cx = V[2 * c] - ax, cy = V[2 * c + 1] - ay;
  const det = bx * cy - by * cx;
  if (det === 0) return null;
  const px = x - ax, py = y - ay;
  const w1 = (px * cy - py * cx) / det;
  const w2 = (bx * py - by * px) / det;
  return { tri: t, w0: 1 - w1 - w2, w1, w2, share: 1 };
}

/** How far outside its triangle a spot lies, in weight terms; 0 inside. */
const outside = (s: MeshSpot) => Math.max(0, -s.w0, -s.w1, -s.w2);

/** Edge `e` of triangle `t`, from its corner `e` to the next, as `x0, y0, x1, y1`. */
function edgeEnds(V: Float64Array, T: Uint32Array, t: number, e: number): [number, number, number, number] {
  const a = T[3 * t + e], b = T[3 * t + (e + 1) % 3];
  return [V[2 * a], V[2 * a + 1], V[2 * b], V[2 * b + 1]];
}

function nearestEdge(V: Float64Array, T: Uint32Array, t: number, x: number, y: number): number {
  const d = [0, 1, 2].map((e) => pointSegmentDistance(x, y, ...edgeEnds(V, T, t, e)));
  return d.indexOf(Math.min(...d));
}

/** `spot` with the closest point on its triangle's edge `edge` as its boundary. */
function projectOntoEdge(V: Float64Array, T: Uint32Array, spot: MeshSpot, edge: number, x: number, y: number): MeshSpot {
  const t = segmentT(x, y, ...edgeEnds(V, T, spot.tri, edge));
  const boundary: [number, number, number] = [0, 0, 0];
  boundary[edge] = 1 - t;
  boundary[(edge + 1) % 3] = t;
  spot.boundary = boundary;
  return spot;
}

/** The edges only one triangle has, each as `3 × triangle + edge`. */
function outlineEdges(T: Uint32Array): number[] {
  const n = T.reduce((m, v) => Math.max(m, v + 1), 0);
  const uses = new Map<number, number>();
  const keyOf = (i: number) => {
    const a = T[i], b = T[i % 3 === 2 ? i - 2 : i + 1];
    return Math.min(a, b) * n + Math.max(a, b);
  };
  T.forEach((_, i) => { uses.set(keyOf(i), (uses.get(keyOf(i)) ?? 0) + 1); });
  return Array.from(T.keys()).filter((i) => uses.get(keyOf(i)) === 1);
}

/** Each triangle's box as `minX, minY, maxX, maxY`, grown by a rounding error of the mesh's size and place. */
function triangleBoxes(V: Float64Array, T: Uint32Array): Float64Array {
  const boxes = new Float64Array((T.length / 3) * 4);
  let most = 0;
  for (let t = 0; t < T.length / 3; t++) {
    const xs = [V[2 * T[3 * t]], V[2 * T[3 * t + 1]], V[2 * T[3 * t + 2]]];
    const ys = [V[2 * T[3 * t] + 1], V[2 * T[3 * t + 1] + 1], V[2 * T[3 * t + 2] + 1]];
    boxes.set([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], 4 * t);
    most = Math.max(most, ...xs.map(Math.abs), ...ys.map(Math.abs));
  }
  return grownBoxes(boxes, T.length / 3, new Float64Array(T.length / 3).fill(1e-12 * most));
}

/** The outline edges of a mesh, looked up by distance. */
function createOutlineLookup(V: Float64Array, T: Uint32Array): (x: number, y: number) => { edge: number; distance: number }[] {
  const edges = outlineEdges(T);
  const ends = Float64Array.from(edges.flatMap((i) => edgeEnds(V, T, Math.floor(i / 3), i % 3)));
  const index = createBoxIndex(segmentBoxes(ends, edges.length), edges.length);
  const box = new Float64Array(4);
  if (!index.bounds(box)) return () => [];
  const size = Math.hypot(box[2] - box[0], box[3] - box[1]);
  const within = (x: number, y: number, r: number) => {
    const found: { edge: number; distance: number }[] = [];
    index.queryBox([x - r, y - r, x + r, y + r], (k) => {
      const distance = pointSegmentDistance(x, y, ends[4 * k], ends[4 * k + 1], ends[4 * k + 2], ends[4 * k + 3]);
      if (distance <= r) found.push({ edge: edges[k], distance });
    });
    return found;
  };
  return (x, y) => {
    // The box is touched somewhere by the outline, so an edge lies within its own distance and size.
    const reach = Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3])) + size;
    let near: { edge: number; distance: number }[] = [];
    for (let r = Math.max(reach / 64, reach - size); near.length === 0 && r < 4 * reach; r *= 2) near = within(x, y, r);
    const nearest = near.reduce((d, n) => Math.min(d, n.distance), Infinity);
    return near.length === 0 ? near : within(x, y, REACH * nearest).sort((a, b) => a.distance - b.distance);
  };
}

/**
 * A lookup of the spots each point of the plane takes in `mesh`. Off the mesh,
 * each outline edge up to {@link REACH} times as far as the nearest takes a
 * share that falls to nothing there, so the point's place runs without a jump
 * between two pieces, or two limbs of one, and near an edge is that edge's own.
 */
export function meshLocator({ vertices: V, triangles: T }: ArapMesh): MeshLocator {
  if (T.length === 0) return () => [];
  const triangles = createBoxIndex(triangleBoxes(V, T), T.length / 3);
  const outlineNear = createOutlineLookup(V, T);
  return (x, y) => {
    let held: MeshSpot | null = null, least = EPS;
    triangles.queryPoint([x, y], (t) => {
      const s = weights(V, T, t, x, y);
      const o = s ? outside(s) : Infinity;
      if (o <= least) { held = s; least = o; }
      return least > 0 || held === null;
    });
    if (held) return [least === 0 ? held : projectOntoEdge(V, T, held, nearestEdge(V, T, (held as MeshSpot).tri, x, y), x, y)];
    const spots: MeshSpot[] = [];
    const near = outlineNear(x, y);
    let total = 0;
    for (const { edge, distance } of near) {
      const spot = weights(V, T, Math.floor(edge / 3), x, y);
      if (!spot) continue;
      spot.share = distance === 0 ? 1 : (REACH * near[0].distance / distance - 1) ** 2;
      total += spot.share;
      spots.push(projectOntoEdge(V, T, spot, edge % 3, x, y));
    }
    for (const spot of spots) spot.share /= total;
    return spots;
  };
}

/** Where `spots` land, each put by `place` and taken by its share. */
export function placeSpots(spots: readonly MeshSpot[], place: (spot: MeshSpot) => { x: number; y: number }): { x: number; y: number } {
  if (spots.length === 1) return place(spots[0]);
  let x = 0, y = 0;
  for (const s of spots) {
    const p = place(s);
    x += s.share * p.x; y += s.share * p.y;
  }
  return { x, y };
}

/** Where `spot` lands on the mesh's vertices placed at `at`. */
export function placeSpot(T: Uint32Array, at: Float64Array, s: MeshSpot): { x: number; y: number } {
  const a = T[3 * s.tri], b = T[3 * s.tri + 1], c = T[3 * s.tri + 2];
  return {
    x: s.w0 * at[2 * a] + s.w1 * at[2 * b] + s.w2 * at[2 * c],
    y: s.w0 * at[2 * a + 1] + s.w1 * at[2 * b + 1] + s.w2 * at[2 * c + 1],
  };
}
