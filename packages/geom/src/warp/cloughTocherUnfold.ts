/**
 * The derivatives and edges that keep every Clough–Tocher piece from folding.
 * A cubic can overshoot a triangle squeezed far more than its neighbors though
 * the triangle itself keeps its side up. So the vertices of one that folds
 * slow down, as a monotone cubic's slopes do, and an edge that no slowing
 * serves straightens, which gives up the smoothness across it.
 */
import type { ArapMesh } from './arap';
import { buildOrdinates, doubleArea, PIECES, STRIDE, type RestFrames, type Shaping } from './cloughTocherOrdinates';

/** How much of its derivative a folding triangle's vertex keeps each time it slows, and how many times it may. At 0.7,
 *  or by leaning the derivative to the triangle that folds, more triangles were left to straighten; six more slowings
 *  saved almost none (148 hard warps, 2026-12-27). */
const SLOW = 0.5, SLOWINGS = 6;
/** How much of its bend an edge keeps each time it straightens, and the bend below which it is straight. */
const STRAIGHTEN = 0.5, STRAIGHT = 0.1;
/** The least Jacobian a piece may reach, as a share of its triangle's own. */
const LEAST = 1e-9;

/** Every triangle's ordinates for the smooth map carrying `mesh` onto its vertices placed at `at`: no piece folds back
 *  on the side its triangle lands on. */
export function unfoldedOrdinates(mesh: ArapMesh, frames: RestFrames, at: Float64Array): Float64Array {
  const T = mesh.triangles, nt = T.length / 3;
  const { edges, edgeCount } = frames;
  const area = Float64Array.from({ length: nt }, (_, t) => doubleArea(at, T, t));
  const shaping: Shaping = { derivatives: vertexDerivatives(mesh, frames, area, at), bend: new Float64Array(edgeCount).fill(1) };
  const out = new Float64Array(STRIDE * nt);
  /** Rebuild the triangles `touched` says have changed, and answer those of them that fold. */
  const rebuild = (touched: (t: number) => boolean): number[] => {
    const folded: number[] = [];
    for (let t = 0; t < nt; t++) {
      if (!touched(t)) continue;
      buildOrdinates(mesh, edges, at, shaping, t, out);
      if (area[t] !== 0 && !isStraight(edges, shaping.bend, t) && folds(out, t, area[t])) folded.push(t);
    }
    return folded;
  };
  const changed = new Uint8Array(Math.max(edgeCount, mesh.vertices.length / 2));
  const touches = (of: Uint32Array) => (t: number) => (changed[of[3 * t]] | changed[of[3 * t + 1]] | changed[of[3 * t + 2]]) !== 0;

  let folded = rebuild(() => true);
  for (let round = 0; round < SLOWINGS && folded.length > 0; round++) {
    changed.fill(0);
    for (const t of folded) for (let i = 3 * t; i < 3 * t + 3; i++) changed[T[i]] = 1;
    shaping.derivatives.forEach((d, j, all) => { if (changed[j >> 2]) all[j] = SLOW * d; });
    folded = rebuild(touches(T));
  }
  while (folded.length > 0) {
    changed.fill(0);
    for (const t of folded) for (let i = 3 * t; i < 3 * t + 3; i++) changed[edges[i]] = 1;
    for (let e = 0; e < edgeCount; e++) {
      if (!changed[e]) continue;
      shaping.bend[e] *= STRAIGHTEN;
      if (shaping.bend[e] < STRAIGHT) shaping.bend[e] = 0;
    }
    folded = rebuild(touches(edges));
  }
  return out;
}

/** Whether every edge of `t` is straight, which leaves its map the affine one between its corners. */
const isStraight = (edges: Uint32Array, bend: Float64Array, t: number): boolean =>
  bend[edges[3 * t]] === 0 && bend[edges[3 * t + 1]] === 0 && bend[edges[3 * t + 2]] === 0;

/**
 * Each vertex's derivative under the deformation `at`, row-major 2×2: the inverse of the mean of its triangles'
 * inverse affine derivatives, weighted by area at rest. As a harmonic mean of slopes does along a line, it stays near
 * the most squeezed of them, where their own mean overshoots it. Zero at a vertex whose triangles agree on no such
 * mean.
 */
function vertexDerivatives(
  { vertices: V, triangles: T }: ArapMesh, { doubleArea: rest }: RestFrames, area: Float64Array, at: Float64Array,
): Float64Array {
  const J = new Float64Array(2 * V.length);
  const weight = new Float64Array(V.length / 2);
  for (let t = 0; t < area.length; t++) {
    if (area[t] === 0) continue;
    const a = 2 * T[3 * t], b = 2 * T[3 * t + 1], c = 2 * T[3 * t + 2];
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1];
    const px = (at[b] - at[a]) / area[t], py = (at[b + 1] - at[a + 1]) / area[t];
    const qx = (at[c] - at[a]) / area[t], qy = (at[c + 1] - at[a + 1]) / area[t];
    const w = Math.abs(rest[t]);
    for (let i = 3 * t; i < 3 * t + 3; i++) {
      const j = 4 * T[i];
      J[j] += w * (ux * qy - vx * py); J[j + 1] += w * (vx * px - ux * qx);
      J[j + 2] += w * (uy * qy - vy * py); J[j + 3] += w * (vy * px - uy * qx);
      weight[T[i]] += w;
    }
  }
  for (let j = 0; j < J.length; j += 4) {
    const [m0, m1, m2, m3] = [J[j], J[j + 1], J[j + 2], J[j + 3]];
    const s = weight[j / 4] / (m0 * m3 - m1 * m2);
    const k = Number.isFinite(s) ? s : 0;
    J[j] = k * m3; J[j + 1] = -k * m1; J[j + 2] = -k * m2; J[j + 3] = k * m0;
  }
  return J;
}

/** The Bernstein terms of a quadratic over a triangle as its weights' powers, and how many ways each arises. */
const QUADRATIC = [[2, 0, 0], [0, 2, 0], [0, 0, 2], [1, 1, 0], [1, 0, 1], [0, 1, 1]];
const WAYS = [1, 1, 1, 2, 2, 2];
/** For each quadratic term, the ordinates (as `PIECES` orders them) one further toward each corner. */
const AHEAD = [[0, 3, 5], [4, 1, 7], [6, 8, 2], [3, 4, 9], [5, 9, 6], [9, 7, 8]];

/** Which term of the quartic each pair of quadratic terms adds to, row by row, and with what weight. */
const QUARTIC = (() => {
  const terms = new Map<string, number>();
  const factorial = [1, 1, 2, 6, 24];
  const pairs = QUADRATIC.flatMap((p, i) => QUADRATIC.map((q, j) => {
    const [a, b, c] = p.map((n, k) => n + q[k]);
    const key = `${a},${b},${c}`;
    if (!terms.has(key)) terms.set(key, terms.size);
    return { term: terms.get(key)!, weight: (WAYS[i] * WAYS[j] * factorial[a] * factorial[b] * factorial[c]) / 24 };
  }));
  return { size: terms.size, term: Uint8Array.from(pairs, (p) => p.term), weight: Float64Array.from(pairs, (p) => p.weight) };
})();

const du = new Float64Array(12), dv = new Float64Array(12), quartic = new Float64Array(QUARTIC.size);

/** Whether a piece of triangle `t`, whose deformed area is half `area`, may fold: its Jacobian is a quartic, which
 *  stays above the least of its Bernstein coefficients. */
function folds(ordinates: Float64Array, t: number, area: number): boolean {
  const base = STRIDE * t, side = Math.sign(area), least = (LEAST * Math.abs(area)) / 27;
  for (const piece of PIECES) {
    for (let i = 0; i < 6; i++) {
      const [a, b, c] = AHEAD[i];
      const o = base + piece[c];
      for (let k = 0; k < 2; k++) {
        du[2 * i + k] = ordinates[base + piece[a] + k] - ordinates[o + k];
        dv[2 * i + k] = ordinates[base + piece[b] + k] - ordinates[o + k];
      }
    }
    quartic.fill(0);
    for (let i = 0, n = 0; i < 6; i++) {
      for (let j = 0; j < 6; j++, n++) {
        quartic[QUARTIC.term[n]] += QUARTIC.weight[n] * (du[2 * i] * dv[2 * j + 1] - du[2 * i + 1] * dv[2 * j]);
      }
    }
    for (let i = 0; i < quartic.length; i++) if (!(side * quartic[i] > least)) return true;
  }
  return false;
}
