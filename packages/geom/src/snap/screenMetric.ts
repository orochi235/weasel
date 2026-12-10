/** Nearest points measured on screen: reach is in pixels, and a view may scale its axes apart. */

import { nearestOnFlat, orthonormalize, solveLeastSquares, type Flat, type Vec } from './flat';

/** The point of a flat nearest a point, in some metric. */
export type Nearest = (f: Flat, p: Vec) => Vec;

/** Off-diagonal and unequal terms of `JᵀJ` below this fraction of its scale count as a uniform map. */
const UNIFORM_TOL = 1e-12;

/** {@link nearestOnFlat} in the metric of `toScreen`'s linear part at the world point `at`: the point of the flat
 *  whose screen position is nearest the point's. In world units where that part is not square, finite, and
 *  invertible, or scales every direction alike. */
export function screenNearest(toScreen: (world: Vec) => Vec, at: Vec): Nearest {
  const cols = linearPartAt(toScreen, at);
  if (!cols) return nearestOnFlat;
  const apply = (v: Vec): Vec => {
    const out = new Array<number>(cols.length).fill(0);
    v.forEach((x, k) => { for (let i = 0; i < out.length; i++) out[i] += x * cols[k][i]; });
    return out;
  };
  return (f, p) => {
    const u = solveLeastSquares(f.dirs.map(apply), apply(p.map((v, i) => v - f.at[i])));
    const out = f.at.slice();
    f.dirs.forEach((d, k) => { for (let i = 0; i < out.length; i++) out[i] += u[k] * d[i]; });
    return out;
  };
}

/** The columns of `toScreen`'s linear part at `at`, by unit differences (exact where the map is affine), or null
 *  where world units serve: a part that is not square, finite, and invertible, or that is a uniform scale. */
function linearPartAt(toScreen: (world: Vec) => Vec, at: Vec): number[][] | null {
  const n = at.length;
  const s0 = toScreen(at);
  if (s0.length !== n) return null;
  const cols = at.map((_, k) => {
    const e = at.slice();
    e[k] += 1;
    return toScreen(e).map((v, i) => v - s0[i]);
  });
  if (!cols.every((c) => c.length === n && c.every(Number.isFinite))) return null;
  if (orthonormalize(cols).length < n) return null;
  const dot = (a: Vec, b: Vec) => a.reduce((s, v, i) => s + v * b[i], 0);
  const scale = dot(cols[0], cols[0]);
  const uniform = cols.every((a, i) => cols.every((b, j) =>
    Math.abs(dot(a, b) - (i === j ? scale : 0)) <= UNIFORM_TOL * scale));
  return uniform ? null : cols;
}
