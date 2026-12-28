/**
 * The Bézier ordinates of a Clough–Tocher triangle (Farin's reduced form):
 * three cubic pieces meeting at the centroid, set by the vertices' positions
 * and derivatives alone.
 */
import type { ArapMesh } from './arap';
import { lerp } from '../scalar';

/** What the interpolant needs of a mesh at rest, set up once per mesh. */
export interface RestFrames {
  /** Twice each triangle's signed area. */
  doubleArea: Float64Array;
  /** Per triangle, the edge opposite each corner, by a number the triangles beside it share. */
  edges: Uint32Array;
  edgeCount: number;
}

export function restFrames({ vertices: V, triangles: T }: ArapMesh): RestFrames {
  const nv = V.length / 2;
  const numbers = new Map<number, number>();
  const edges = Uint32Array.from(T, (_, i) => {
    const t = i - (i % 3), a = T[t + ((i + 1) % 3)], b = T[t + ((i + 2) % 3)];
    const key = Math.min(a, b) * nv + Math.max(a, b);
    const held = numbers.get(key);
    if (held !== undefined) return held;
    numbers.set(key, numbers.size);
    return numbers.size - 1;
  });
  return { doubleArea: Float64Array.from({ length: T.length / 3 }, (_, t) => doubleArea(V, T, t)), edges, edgeCount: numbers.size };
}

/** Twice triangle `t`'s signed area with its vertices at `P`. */
export function doubleArea(P: Float64Array, T: Uint32Array, t: number): number {
  const a = 2 * T[3 * t], b = 2 * T[3 * t + 1], c = 2 * T[3 * t + 2];
  return (P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[b + 1] - P[a + 1]) * (P[c] - P[a]);
}

/** What shapes a triangle's pieces besides where its corners land. */
export interface Shaping {
  /** Each vertex's derivative, row-major 2×2. */
  derivatives: Float64Array;
  /** Per edge, how far it bends off its chord toward what the derivatives at its ends ask: 1 all the way, and there
   *  the map turns smoothly across it; 0 leaves it straight and evenly paced. */
  bend: Float64Array;
}

/*
 * A triangle's 19 points. For corner i: its position F+i, its ordinate toward
 * the centroid S+i and the next one in, I+i. Toward the corner after it, N+i,
 * and the one before, P+i. M+k sits on the edge opposite corner k, and C is
 * the centroid.
 */
const F = 0, S = 3, I = 6, N = 9, P = 12, M = 15, C = 18;
/** Numbers a triangle's ordinates take: x and y of each point. */
export const STRIDE = 38;

/** For the piece beside the edge opposite each corner, where each of its ten ordinates sits, in the order 300, 030,
 *  003, 210, 120, 201, 102, 021, 012, 111 of its weights on the two corners after that one and the centroid. */
export const PIECES = [0, 1, 2].map((k) => {
  const a = (k + 1) % 3, b = (k + 2) % 3;
  return Int32Array.from([F + a, F + b, C, N + a, P + b, S + a, I + a, S + b, I + b, M + k], (o) => 2 * o);
});

/** Write triangle `t`'s ordinates into `out` from `STRIDE * t`. */
export function buildOrdinates(
  { vertices: V, triangles: T }: ArapMesh, edges: Uint32Array, at: Float64Array, { derivatives: J, bend }: Shaping, t: number, out: Float64Array,
): void {
  const base = STRIDE * t;
  /** The ordinate a third of the way from corner `k` to corner `to` along edge `e`. */
  const toward = (o: number, k: number, to: number, e: number) => {
    const v = 2 * T[3 * t + k], u = 2 * T[3 * t + to], j = 2 * v, s = bend[edges[3 * t + e]];
    const dx = V[u] - V[v], dy = V[u + 1] - V[v + 1];
    const cx = at[u] - at[v], cy = at[u + 1] - at[v + 1];
    out[base + 2 * o] = at[v] + lerp(cx, J[j] * dx + J[j + 1] * dy, s) / 3;
    out[base + 2 * o + 1] = at[v + 1] + lerp(cy, J[j + 2] * dx + J[j + 3] * dy, s) / 3;
  };
  for (let k = 0; k < 3; k++) {
    const n = (k + 1) % 3, p = (k + 2) % 3, v = 2 * T[3 * t + k];
    out[base + 2 * (F + k)] = at[v];
    out[base + 2 * (F + k) + 1] = at[v + 1];
    toward(N + k, k, n, p);
    toward(P + k, k, p, n);
  }
  for (let c = base; c < base + 2; c++) {
    // Each ordinate toward the centroid lies in the plane of its corner's other three.
    for (let k = 0; k < 3; k++) out[c + 2 * (S + k)] = (out[c + 2 * (F + k)] + out[c + 2 * (N + k)] + out[c + 2 * (P + k)]) / 3;
  }
  for (let k = 0; k < 3; k++) buildAcross(V, T, t, k, out);
  for (let c = base; c < base + 2; c++) {
    // The ordinate beside corner k's on the spoke to the centroid lies between the two edges that meet at k.
    for (let k = 0; k < 3; k++) out[c + 2 * (I + k)] = (out[c + 2 * (S + k)] + out[c + 2 * (M + (k + 1) % 3)] + out[c + 2 * (M + (k + 2) % 3)]) / 3;
    out[c + 2 * C] = (out[c + 2 * I] + out[c + 2 * (I + 1)] + out[c + 2 * (I + 2)]) / 3;
  }
}

/** The ordinate on the edge opposite corner `k` that makes the derivative along the edge's normal linear along the
 *  edge: then both triangles beside it agree on it. */
function buildAcross(V: Float64Array, T: Uint32Array, t: number, k: number, out: Float64Array): void {
  const a = (k + 1) % 3, b = (k + 2) % 3;
  const va = 2 * T[3 * t + a], vb = 2 * T[3 * t + b], vk = 2 * T[3 * t + k];
  const ex = V[vb] - V[va], ey = V[vb + 1] - V[va + 1];
  // Where the centroid falls along the edge.
  const lb = ((ex + V[vk] - V[va]) * ex + (ey + V[vk + 1] - V[va + 1]) * ey) / (3 * (ex * ex + ey * ey)), la = 1 - lb;
  for (let c = STRIDE * t; c < STRIDE * t + 2; c++) {
    const fa = out[c + 2 * (F + a)], fb = out[c + 2 * (F + b)], na = out[c + 2 * (N + a)], pb = out[c + 2 * (P + b)];
    out[c + 2 * (M + k)] = la * na + lb * pb
      + 0.5 * (out[c + 2 * (S + a)] - la * fa - lb * na + out[c + 2 * (S + b)] - la * pb - lb * fb);
  }
}
