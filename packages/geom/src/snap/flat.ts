/** Affine subspaces ("flats") over plain number arrays, in any dimension:
 *  the points, lines and planes a snap resolves against. */

import { maxOf } from '../scalar';

/** A point or a direction, as its coordinates in any dimension. */
export type Vec = readonly number[];

/** The affine subspace `at + span(dirs)`. `dirs` need not be orthonormal or
 *  independent; a zero or repeated direction adds nothing. */
export interface Flat {
  at: Vec;
  dirs: readonly Vec[];
}

/** A direction left with less than this fraction of its length after the
 *  ones before it are taken out counts as dependent on them. The solve's
 *  pivots are those leftover lengths squared, so it shares this one value.
 *  Squaring loses angles below about 1e-8 rad to rounding; at 1e-8 the two
 *  verdicts part, so this sits two decades clear. */
const RANK_TOL = 1e-6;

function dotv(a: Vec, b: Vec): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function normv(a: Vec): number {
  return Math.sqrt(dotv(a, a));
}

function isFiniteVec(a: Vec): boolean {
  return a.every(Number.isFinite);
}

/** An orthonormal basis of `span(vecs)`, built by Gram-Schmidt with a second
 *  pass for stability. Non-finite and dependent vectors are dropped. */
export function orthonormalize(vecs: readonly Vec[], start: readonly Vec[] = []): number[][] {
  const basis: number[][] = start.map((q) => q.slice());
  const out: number[][] = [];
  for (const d of vecs) {
    if (!isFiniteVec(d)) continue;
    let v = d.slice();
    let n0 = normv(v);
    if (!(n0 > 1e-150 && n0 < 1e150)) {
      // The square under- or overflows; only the direction counts, so bring it into range first.
      const m = maxOf(v, Math.abs);
      if (!(m > 0)) continue;
      v = v.map((x) => x / m);
      n0 = normv(v);
    }
    for (let pass = 0; pass < 2; pass++) {
      for (const q of basis) {
        const k = dotv(v, q);
        for (let i = 0; i < v.length; i++) v[i] -= k * q[i];
      }
    }
    const n = normv(v);
    if (n <= RANK_TOL * n0) continue;
    for (let i = 0; i < v.length; i++) v[i] /= n;
    basis.push(v);
    out.push(v);
  }
  return out;
}

/** An orthonormal basis of the orthogonal complement of the orthonormal `basis` in R^n. */
function complement(basis: readonly Vec[], n: number): number[][] {
  const axes: number[][] = [];
  for (let i = 0; i < n; i++) axes.push(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  return orthonormalize(axes, basis);
}

/** The flat's dimension: the rank of its directions. */
export function flatDim(f: Flat): number {
  return orthonormalize(f.dirs).length;
}

/** The point of `f` nearest `p`. */
export function nearestOnFlat(f: Flat, p: Vec): Vec {
  const out = f.at.slice();
  for (const q of orthonormalize(f.dirs)) {
    let k = 0;
    for (let i = 0; i < q.length; i++) k += q[i] * (p[i] - f.at[i]);
    for (let i = 0; i < out.length; i++) out[i] += k * q[i];
  }
  return out;
}

/** The point of `f` nearest `p`, its coordinates along `f.dirs` clamped to
 *  `span`'s ranges: on a segment or a bounded face, where its bounds allow.
 *  With no `span`, `nearestOnFlat`. */
export function nearestInSpan(f: Flat, p: Vec, span?: readonly (readonly [number, number])[]): Vec {
  const near = nearestOnFlat(f, p);
  if (!span) return near;
  const u = solveLeastSquares(f.dirs, near.map((x, i) => x - f.at[i]));
  const out = f.at.slice();
  f.dirs.forEach((d, j) => {
    const r = span[j];
    const t = r ? Math.min(Math.max(u[j], r[0]), r[1]) : u[j];
    for (let i = 0; i < out.length; i++) out[i] += t * d[i];
  });
  return out;
}

/**
 * The `x` minimizing `|Σ x_j cols_j − rhs|`, through the normal equations.
 * A column within `RANK_TOL` of the span of the kept ones before it is
 * dropped, the same verdict `orthonormalize` reaches, and its unknown is zero.
 */
export function solveLeastSquares(given: readonly Vec[], rhs: Vec): number[] {
  const k = given.length;
  // A column whose square under- or overflows is solved for in range, as `orthonormalize` takes it.
  const scales = given.map((c) => {
    const n = normv(c);
    if (n > 1e-150 && n < 1e150) return 1;
    const m = maxOf(c, Math.abs);
    return m > 0 && m < Infinity ? m : 1;
  });
  const cols = given.map((c, j) => (scales[j] === 1 ? c : c.map((v) => v / scales[j]!)));
  const m = cols.map((a) => [...cols.map((b) => dotv(a, b)), dotv(a, rhs)]);
  const len2 = m.map((r, i) => r[i]);
  const kept: number[] = [];
  for (let col = 0; col < k; col++) {
    if (!(m[col][col] > RANK_TOL * RANK_TOL * len2[col])) continue;
    for (let r = col + 1; r < k; r++) {
      const f = m[r][col] / m[col][col];
      for (let c = col; c <= k; c++) m[r][c] -= f * m[col][c];
    }
    kept.push(col);
  }
  const x = new Array<number>(k).fill(0);
  for (let p = kept.length - 1; p >= 0; p--) {
    const col = kept[p];
    let s = m[col][k];
    for (let q = p + 1; q < kept.length; q++) s -= m[col][kept[q]] * x[kept[q]];
    x[col] = s / m[col][col];
  }
  return x.map((v, j) => v / scales[j]!);
}

/** The nearest pair of points, one on each flat. Parallel flats have many
 *  such pairs; this returns one of them. */
export function nearestBetweenFlats(a: Flat, b: Flat): { onA: Vec; onB: Vec } {
  const qa = orthonormalize(a.dirs);
  const qb = orthonormalize(b.dirs);
  const d = b.at.map((v, i) => v - a.at[i]);
  const x = solveLeastSquares([...qa, ...qb.map((q) => q.map((v) => -v))], d);
  const onA = a.at.slice();
  const onB = b.at.slice();
  qa.forEach((q, j) => q.forEach((v, i) => { onA[i] += x[j] * v; }));
  qb.forEach((q, j) => q.forEach((v, i) => { onB[i] += x[qa.length + j] * v; }));
  return { onA, onB };
}

/** `a ∩ b`, or null when they miss each other by more than `eps`. */
export function intersectFlats(a: Flat, b: Flat, eps = 1e-6): Flat | null {
  const { onA, onB } = nearestBetweenFlats(a, b);
  let gap2 = 0;
  for (let i = 0; i < onA.length; i++) gap2 += (onA[i] - onB[i]) ** 2;
  if (!(Math.sqrt(gap2) <= eps) || !isFiniteVec(onA)) return null;
  const n = a.at.length;
  const normals = orthonormalize([
    ...complement(orthonormalize(a.dirs), n),
    ...complement(orthonormalize(b.dirs), n),
  ]);
  return { at: onA, dirs: complement(normals, n) };
}
