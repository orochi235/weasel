import type { Affine } from './affine';

/**
 * The affine map carrying the points of `from` closest to those of `to`, by
 * least squares; both are interleaved `x, y` streams of the same length. When
 * the points lie on one line an affine map is not determined, and the
 * similarity (turn, even scale and move) is returned instead. Null for fewer
 * than two distinct points.
 */
export function fitAffine(from: ArrayLike<number>, to: ArrayLike<number>): Affine | null {
  const n = Math.min(from.length, to.length) >> 1;
  if (n === 0) return null;
  // Everything is measured from the first point of each stream: a repeated point is then exactly no distance off,
  // and points far from the origin keep the differences between them.
  const fx0 = from[0], fy0 = from[1], tx0 = to[0], ty0 = to[1];
  let fx = 0, fy = 0, tx = 0, ty = 0;
  for (let i = 0; i < n; i++) {
    fx += from[2 * i] - fx0; fy += from[2 * i + 1] - fy0; tx += to[2 * i] - tx0; ty += to[2 * i + 1] - ty0;
  }
  fx /= n; fy /= n; tx /= n; ty /= n;
  // Centered sums: sxx = Σ x², sxy = Σ x·y, and so on, from on the left, to on the right.
  let sxx = 0, sxy = 0, syy = 0, sxu = 0, syu = 0, sxv = 0, syv = 0;
  for (let i = 0; i < n; i++) {
    const x = from[2 * i] - fx0 - fx, y = from[2 * i + 1] - fy0 - fy;
    const u = to[2 * i] - tx0 - tx, v = to[2 * i + 1] - ty0 - ty;
    sxx += x * x; sxy += x * y; syy += y * y;
    sxu += x * u; syu += y * u; sxv += x * v; syv += y * v;
  }
  const spread = sxx + syy;
  if (!(spread > 0)) return null;
  const swap = syy > sxx;
  const major = swap ? syy : sxx;
  const projection = sxy / major;
  const projectedU = (swap ? syu : sxu) / major;
  const projectedV = (swap ? syv : sxv) / major;
  let residual = 0, ru = 0, rv = 0;
  for (let i = 0; i < n; i++) {
    const x = from[2 * i] - fx0 - fx, y = from[2 * i + 1] - fy0 - fy;
    const primary = swap ? y : x;
    const orthogonal = (swap ? x : y) - projection * primary;
    residual += orthogonal * orthogonal;
    ru += orthogonal * (to[2 * i] - tx0 - tx - projectedU * primary);
    rv += orthogonal * (to[2 * i + 1] - ty0 - ty - projectedV * primary);
  }
  let a = (sxu + syv) / spread, b = (sxv - syu) / spread;
  let c = -b, d = a;
  const noise = 4 * n * Number.EPSILON;
  if (residual > noise * noise * spread) {
    const minorU = ru / residual, minorV = rv / residual;
    const majorU = projectedU - projection * minorU;
    const majorV = projectedV - projection * minorV;
    [a, b, c, d] = swap ? [minorU, minorV, majorU, majorV] : [majorU, majorV, minorU, minorV];
  }
  return [
    a, b, c, d,
    tx0 - a * fx0 - c * fy0 + (tx - a * fx - c * fy),
    ty0 - b * fx0 - d * fy0 + (ty - b * fx - d * fy),
  ];
}
