/** Least squares over columns that may depend on one another. */

import { dotv, normv, orthonormalize, type Vec } from './flat';

/** `v` less its part along the unit vector `q`, in place; that part's length. */
function takeOut(v: number[], q: Vec): number {
  const k = dotv(v, q);
  for (let i = 0; i < v.length; i++) v[i] -= k * q[i];
  return k;
}

/** An orthonormal basis of the columns' span, longest remainder first, and the column each came from. A remainder no
 *  longer than `tol` counts as nothing. */
function pivoted(cols: readonly Vec[], tol: number): { basis: number[][]; from: number[] } {
  const rest = cols.map((c) => c.slice());
  const basis: number[][] = [];
  const from: number[] = [];
  const open = new Set(cols.keys());
  for (;;) {
    let pick = -1;
    let most = tol;
    for (const j of open) {
      const n = normv(rest[j]!);
      if (n > most) { most = n; pick = j; }
    }
    if (pick < 0) return { basis, from };
    open.delete(pick);
    const v = rest[pick]!;
    for (const q of basis) takeOut(v, q);
    const n = normv(v);
    if (!(n > tol)) continue;
    for (let i = 0; i < v.length; i++) v[i] /= n;
    basis.push(v);
    from.push(pick);
    for (const j of open) takeOut(rest[j]!, v);
  }
}

/**
 * The shortest `x` minimizing `|Σ x_j cols_j − rhs|`. What is left of a column once the others are taken out counts
 * as nothing at or under the length `tol`, so columns that depend on one another share what they carry.
 */
export function minNormSolve(cols: readonly Vec[], rhs: Vec, tol: number): number[] {
  const { basis, from } = pivoted(cols, tol);
  const r = basis.map((q) => cols.map((c) => dotv(q, c)));
  /** The coefficients on the pivot columns alone that combine to `c` in `basis`. */
  const solve = (c: number[]): number[] => {
    const x = new Array<number>(cols.length).fill(0);
    for (let i = basis.length - 1; i >= 0; i--) {
      let s = c[i]!;
      for (let p = i + 1; p < basis.length; p++) s -= r[i]![from[p]!]! * x[from[p]!]!;
      x[from[i]!] = s / r[i]![from[i]!]!;
    }
    return x;
  };
  const x = solve(basis.map((q) => dotv(q, rhs)));
  if (basis.length === cols.length) return x;
  const nulls: number[][] = [];
  for (let j = 0; j < cols.length; j++) {
    if (from.includes(j)) continue;
    const v = solve(r.map((row) => -row[j]!));
    v[j] = 1;
    nulls.push(v);
  }
  for (const q of orthonormalize(nulls)) takeOut(x, q);
  return x;
}

/** An orthonormal basis of the vectors in R^n at right angles to every one of `rows`, a row no longer than `tol`
 *  counting as none. */
export function nullSpace(rows: readonly Vec[], n: number, tol: number): number[][] {
  const axes = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  return orthonormalize(axes, pivoted(rows, tol).basis);
}
