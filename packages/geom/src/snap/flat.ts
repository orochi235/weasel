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
 *  ones before it are taken out counts as dependent on them. */
const RANK_TOL = 1e-6;

/** The dot product of two vectors of one length. */
export function dotv(a: Vec, b: Vec): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/** A vector's length, by its square. */
export function normv(a: Vec): number {
  return Math.sqrt(dotv(a, a));
}

/** Whether every component is finite. */
export function isFiniteVec(a: Vec): boolean {
  return a.every(Number.isFinite);
}

/** An orthonormal basis of `span(vecs)`, built by Gram-Schmidt with a second
 *  pass for stability. Non-finite and dependent vectors are dropped; a caller that
 *  already knows its vectors are independent passes a `tol` of 0. */
export function orthonormalize(vecs: readonly Vec[], start: readonly Vec[] = [], tol = RANK_TOL): number[][] {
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
    if (n <= tol * n0) continue;
    for (let i = 0; i < v.length; i++) v[i] /= n;
    basis.push(v);
    out.push(v);
  }
  return out;
}

/** An orthonormal basis of the orthogonal complement of the orthonormal `basis` in R^n. */
export function complement(basis: readonly Vec[], n: number): number[][] {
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

/** Orthogonalized equations: `m`'s last column is the right-hand side, and `kept` the columns no kept one
 *  before them spans to within `RANK_TOL`. */
interface Eliminated {
  m: number[][];
  kept: number[];
  scales: number[];
}

function eliminate(given: readonly Vec[], rhs: Vec): Eliminated {
  const k = given.length;
  // A column whose square under- or overflows is solved for in range, as `orthonormalize` takes it.
  const scales = given.map((c) => {
    const n = normv(c);
    if (n > 1e-150 && n < 1e150) return 1;
    const m = maxOf(c, Math.abs);
    return m > 0 && m < Infinity ? m : 1;
  });
  const cols = given.map((c, j) => (scales[j] === 1 ? c : c.map((v) => v / scales[j]!)));
  const m: number[][] = [];
  const basis: Vec[] = [];
  const kept: number[] = [];
  for (const [col, c] of cols.entries()) {
    const left = c.slice();
    for (let pass = 0; pass < 2; pass++) {
      for (const [j, q] of basis.entries()) {
        const component = dotv(q, left);
        m[kept[j]!]![col]! += component;
        for (let i = 0; i < left.length; i++) left[i]! -= component * q[i]!;
      }
    }
    const length = normv(left);
    if (!(length > RANK_TOL * normv(c))) continue;
    const q = left.map((v) => v / length);
    const row = new Array<number>(k + 1).fill(0);
    row[col] = length;
    row[k] = dotv(q, rhs);
    m[col] = row;
    basis.push(q);
    kept.push(col);
  }
  return { m, kept, scales };
}

/** The combination of the kept columns that makes column `of` of the eliminated equations. */
function backSolve({ m, kept, scales }: Eliminated, of: number): number[] {
  const x = new Array<number>(scales.length).fill(0);
  for (let p = kept.length - 1; p >= 0; p--) {
    const col = kept[p];
    let s = m[col][of];
    for (let q = p + 1; q < kept.length; q++) s -= m[col][kept[q]] * x[kept[q]];
    x[col] = s / m[col][col];
  }
  return x.map((v, j) => v / scales[j]!);
}

/**
 * The `x` minimizing `|Σ x_j cols_j − rhs|`, through orthogonalization.
 * A column within `RANK_TOL` of the span of the kept ones before it is
 * dropped, the same verdict `orthonormalize` reaches, and its unknown is zero.
 */
export function solveLeastSquares(given: readonly Vec[], rhs: Vec): number[] {
  return backSolve(eliminate(given, rhs), given.length);
}

/** The nearest pair of points, one on each flat, and `a`'s directions that `b` shares: one for each of `b`'s the solve
 *  finds dependent on the rest. */
function meeting(a: Flat, b: Flat): { onA: number[]; onB: number[]; shared: () => number[][] } {
  const qa = orthonormalize(a.dirs);
  const qb = orthonormalize(b.dirs);
  const d = b.at.map((v, i) => v - a.at[i]);
  const cols = [...qa, ...qb.map((q) => q.map((v) => -v))];
  const solved = eliminate(cols, d);
  const x = backSolve(solved, cols.length);
  const onA = a.at.slice();
  const onB = b.at.slice();
  qa.forEach((q, j) => { q.forEach((v, i) => { onA[i] += x[j] * v; }); });
  qb.forEach((q, j) => { q.forEach((v, i) => { onB[i] += x[qa.length + j] * v; }); });
  const shared = () => {
    const out: number[][] = [];
    for (let j = qa.length; j < cols.length; j++) {
      if (solved.kept.includes(j)) continue;
      const by = backSolve(solved, j);
      out.push(a.at.map((_, i) => qa.reduce((s, q, n) => s + by[n]! * q[i]!, 0)));
    }
    return orthonormalize(out, [], 0);
  };
  return { onA, onB, shared };
}

/** The nearest pair of points, one on each flat. Parallel flats have many
 *  such pairs; this returns one of them. */
export function nearestBetweenFlats(a: Flat, b: Flat): { onA: Vec; onB: Vec } {
  const { onA, onB } = meeting(a, b);
  return { onA, onB };
}

/** `a ∩ b`, on `a`, or null when they miss each other by more than `eps`. */
export function intersectFlats(a: Flat, b: Flat, eps = 1e-6): Flat | null {
  const { onA, onB, shared } = meeting(a, b);
  if (!(Math.hypot(...onA.map((v, i) => v - onB[i])) <= eps) || !isFiniteVec(onA)) return null;
  return { at: onA, dirs: shared() };
}
