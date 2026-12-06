/** Measuring one Bézier segment by arc length, and finding where a run of it ends. */

/** @internal Eight-point Gauss–Legendre nodes and weights on -1..1. */
export const GL_X = [-0.9602898564975363, -0.7966664774136267, -0.5255324099163290, -0.1834346424956498,
  0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363];
export const GL_W = [0.1012285362903763, 0.2223810344533745, 0.3137066458778873, 0.3626837833783620,
  0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];

/** @internal The four-point rule. */
export const G4_X = [-0.8611363115940526, -0.3399810435848563, 0.3399810435848563, 0.8611363115940526];
export const G4_W = [0.3478548451374538, 0.6521451548625461, 0.6521451548625461, 0.3478548451374538];

/** How far the eight-point rule may sit from the four-point one on a panel, as a share of the
 *  segment's size, before the panel is refined. */
export const PANEL_AGREE = 1e-9;
/** A derivative root is a cusp or a dip in speed when the dip is narrower than this many panel
 *  widths: its speed over the curvature of its path there, `|B′| / |B″|`, a width in `t`. */
const DIP_PANELS = 1;
/** A dip this share of a panel from its edge marks the panel across the edge too: its shoulder
 *  sits in the gap before the edge's nearest Gauss node. */
const EDGE_NEAR = 0.05;
/** How closely a refined panel's halves must agree, as a share of the segment's size. */
const SETTLE = 1e-13;

/** Component `k` of the segment's derivative at `t`. */
function velocity(c: ArrayLike<number>, dim: number, t: number, k: number): number {
  const n = c.length / dim - 1;
  const u = 1 - t;
  const d0 = c[dim + k] - c[k];
  return n === 1 ? d0
    : n === 2 ? 2 * (u * d0 + t * (c[2 * dim + k] - c[dim + k]))
      : 3 * (u * u * d0 + 2 * u * t * (c[2 * dim + k] - c[dim + k]) + t * t * (c[3 * dim + k] - c[2 * dim + k]));
}

/** The speed of the segment at `t`: the length of its derivative. */
function speed(c: ArrayLike<number>, dim: number, t: number): number {
  let sum = 0;
  for (let k = 0; k < dim; k++) { const v = velocity(c, dim, t, k); sum += v * v; }
  // The quadrature's hot path: only a square past the safe range pays for the scaled norm.
  return safeSquare(sum) ? Math.sqrt(sum) : norm(dim, (k) => velocity(c, dim, t, k));
}

/** A zero sum is not safe: squares that underflowed read 0 for a nonzero vector, so the scaled norm settles it. */
const safeSquare = (sum: number): boolean => sum < SQUARE_MAX && sum > SQUARE_MIN;

/** Squares within this range neither overflow nor lose their digits to underflow. */
const SQUARE_MAX = 1e300, SQUARE_MIN = 1e-280;

/** The length of the vector of `dim` components `at` gives: squared and summed where
 *  that is safe, else scaled by the largest first, so a finite length stays finite. */
function norm(dim: number, at: (k: number) => number): number {
  let sum = 0;
  for (let k = 0; k < dim; k++) { const v = at(k); sum += v * v; }
  if (safeSquare(sum)) return Math.sqrt(sum);
  let big = 0;
  for (let k = 0; k < dim; k++) big = Math.max(big, Math.abs(at(k)));
  if (!(big > 0) || !Number.isFinite(big)) return big;
  let scaled = 0;
  for (let k = 0; k < dim; k++) { const v = at(k) / big; scaled += v * v; }
  return big * Math.sqrt(scaled);
}

function rule(c: ArrayLike<number>, dim: number, a: number, b: number, xs: readonly number[], ws: readonly number[]): number {
  const mid = (a + b) / 2, half = (b - a) / 2;
  let sum = 0;
  for (let i = 0; i < xs.length; i++) sum += ws[i] * speed(c, dim, mid + xs[i] * half);
  return sum * half;
}

/** `whole`, the eight-point length over `a..b`, refined by halves until they agree within `tol`.
 *  A difference that is not a number counts as settled. */
function refined(c: ArrayLike<number>, dim: number, a: number, b: number, whole: number, tol: number, depth: number): number {
  const m = (a + b) / 2;
  const l = rule(c, dim, a, m, GL_X, GL_W), r = rule(c, dim, m, b, GL_X, GL_W);
  if (depth >= 20 || !(Math.abs(l + r - whole) > tol)) return l + r;
  return refined(c, dim, a, m, l, tol, depth + 1) + refined(c, dim, m, b, r, tol, depth + 1);
}

/** @internal The length of the control polygon: the segment's own size, which tolerances scale by. */
export function hullLength(c: ArrayLike<number>, dim: number): number {
  let sum = 0;
  for (let i = dim; i < c.length; i += dim) sum += norm(dim, (k) => c[i + k] - c[i - dim + k]);
  return sum;
}

/** Past this size a coordinate's derivatives, up to 24 times it, can overflow. */
const HUGE = Number.MAX_VALUE / 32;

/** @internal The power of two that brings `c`'s largest coordinate under 1 when its derivatives could overflow,
 *  else 1: lengths measured on `c` scaled by it, then divided by it, stay finite while the true length is. */
export function unitFor(c: ArrayLike<number>): number {
  let big = 0;
  for (let i = 0; i < c.length; i++) big = Math.max(big, Math.abs(c[i]));
  return big > HUGE ? 2 ** -Math.ceil(Math.log2(big)) : 1;
}

/** @internal `c` with every coordinate multiplied by `unit`. */
export const scaledBy = (c: ArrayLike<number>, unit: number): number[] => Array.from(c, (x) => x * unit);

/** @internal */
export function finite(c: ArrayLike<number>): boolean {
  for (let i = 0; i < c.length; i++) if (!Number.isFinite(c[i])) return false;
  return true;
}

/** Where a component of the segment's derivative is zero, strictly inside `a..b`, ascending:
 *  the only places a cusp or a dip in speed can sit, which an error estimate can step over. */
function derivativeRoots(c: ArrayLike<number>, dim: number, a: number, b: number): number[] {
  const n = c.length / dim - 1;
  const out: number[] = [];
  const keep = (t: number) => { if (t > a && t < b) out.push(t); };
  for (let k = 0; k < dim; k++) {
    const d0 = c[dim + k] - c[k];
    const d1 = c[2 * dim + k] - c[dim + k];
    if (n === 2) {
      if (d0 !== d1) keep(d0 / (d0 - d1));
      continue;
    }
    // Bernstein (d0, d1, d2) as A t² + B t + C.
    const d2 = c[3 * dim + k] - c[2 * dim + k];
    const A = d0 - 2 * d1 + d2, B = 2 * (d1 - d0), C = d0;
    if (Math.abs(A) <= 1e-12 * (Math.abs(B) + Math.abs(C))) {
      if (B !== 0) keep(-C / B);
      continue;
    }
    const disc = B * B - 4 * A * C;
    if (disc < 0) continue;
    // The stable pair: one root from the sum that cannot cancel, the other from the product.
    const q = -(B + Math.sign(B || 1) * Math.sqrt(disc)) / 2;
    keep(q / A);
    if (q !== 0) keep(C / q);
  }
  out.sort((x, y) => x - y);
  return out.filter((t, i) => i === 0 || t !== out[i - 1]);
}

/** @internal Whether a dip in `roots` sits inside `a..b` or near enough an edge that {@link lengthOver} would refine there. */
export function dipNear(roots: readonly number[], a: number, b: number): boolean {
  const pad = EDGE_NEAR * (b - a);
  for (const r of roots) if (r > a - pad && r < b + pad) return true;
  return false;
}

/** The eight-point length over `p0..p1`, refined when it sits beside a slow root or its
 *  four-point rule disagrees. */
function panelLength(c: ArrayLike<number>, dim: number, p0: number, p1: number, size: number, beside: boolean): number {
  if (!(p1 > p0)) return 0;
  const g8 = rule(c, dim, p0, p1, GL_X, GL_W);
  const settled = !beside && !(Math.abs(g8 - rule(c, dim, p0, p1, G4_X, G4_W)) > PANEL_AGREE * size);
  return settled ? g8 : refined(c, dim, p0, p1, g8, SETTLE * size, 0);
}

/**
 * Length of a Bézier segment between parameters `a` and `b`, by Gauss–Legendre
 * over eight panels, split where a component of its derivative is zero and
 * the speed dips there within a panel's width. The panels beside such a root
 * are halved until they settle, and so is any other where the eight- and
 * four-point rules disagree. `coords` holds its control
 * points flat, `dim` components each: two points for a line, three for a
 * quadratic, four for a cubic. Signed, as an integral is: `b` before `a`
 * gives the length from `b` to `a`, negated. NaN when a coordinate is not finite.
 */
export function segmentLength(coords: ArrayLike<number>, dim: 2 | 3, a = 0, b = 1): number {
  if (!finite(coords)) return NaN;
  const unit = unitFor(coords);
  if (unit !== 1) return segmentLength(scaledBy(coords, unit), dim, a, b) / unit;
  if (coords.length === 2 * dim) return speed(coords, dim, 0) * (b - a);
  if (b < a) return -segmentLength(coords, dim, b, a);
  const size = hullLength(coords, dim);
  return lengthOver(coords, dim, a, b, size, speedDips(coords, dim));
}

/** The length of the segment's second derivative at `t`. */
function bend(c: ArrayLike<number>, dim: number, t: number): number {
  const n = c.length / dim - 1;
  return norm(dim, (k) => {
    const e0 = c[2 * dim + k] - 2 * c[dim + k] + c[k];
    return n === 2 ? 2 * e0 : 6 * ((1 - t) * e0 + t * (c[3 * dim + k] - 2 * c[2 * dim + k] + c[dim + k]));
  });
}

/** A derivative root inside 0..1, and how wide its dip in speed is, in `t`. */
export interface Dip { t: number; width: number }

/** @internal The derivative roots inside 0..1, each with the width of its dip. */
export function speedDips(c: ArrayLike<number>, dim: number): Dip[] {
  return derivativeRoots(c, dim, 0, 1).map((t) => {
    const b = bend(c, dim, t);
    return { t, width: b > 0 ? speed(c, dim, t) / b : Infinity };
  });
}

/** @internal The dips a panel `h` wide cannot be trusted to see: narrower than {@link DIP_PANELS} panels. */
export function dipsFor(dips: readonly Dip[], h: number): number[] {
  const out: number[] = [];
  for (const d of dips) if (d.width < DIP_PANELS * h) out.push(d.t);
  return out;
}

/** @internal {@link segmentLength} over `a..b` in `panels` panels, given the segment's size and its dips. */
export function lengthOver(
  c: ArrayLike<number>, dim: number, a: number, b: number, size: number, dips: readonly Dip[], panels = 8,
): number {
  const h = (b - a) / panels;
  const last = panels - 1;
  let sum = 0;
  const roots = dipsFor(dips, h);
  if (roots.length === 0) {
    for (let k = 0; k < panels; k++) sum += panelLength(c, dim, a + k * h, k === last ? b : a + (k + 1) * h, size, false);
    return sum;
  }
  const near = (t: number): boolean => roots.some((r) => Math.abs(r - t) <= EDGE_NEAR * h);
  let r = 0;
  while (r < roots.length && roots[r] <= a) r++;
  for (let k = 0; k < panels; k++) {
    const p0 = a + k * h, p1 = k === last ? b : p0 + h;
    let from = p0;
    // A dip splits its panel, and every piece that touches one, or comes near, is refined.
    while (r < roots.length && roots[r] < p1) {
      sum += panelLength(c, dim, from, roots[r], size, true);
      from = roots[r++];
    }
    sum += panelLength(c, dim, from, p1, size, near(from) || near(p1));
  }
  return sum;
}

/**
 * The parameter at which the segment {@link segmentLength} reads has run
 * `length` from its start, clamped to 0..1: Newton steps on the arc length,
 * held inside a shrinking bracket. `total` is its whole length, when the
 * caller has it; it is trusted, not checked, and a wrong one misplaces the
 * clamp and the first guess. 0 when a coordinate is not finite, as for a
 * segment of no length.
 */
export function segmentTAtLength(
  coords: ArrayLike<number>, dim: 2 | 3, length: number, total = segmentLength(coords, dim),
): number {
  if (length <= 0 || !(total > 0) || !Number.isFinite(total)) return 0;
  if (length >= total) return 1;
  if (coords.length === 2 * dim) return length / total;
  const unit = unitFor(coords);
  if (unit !== 1) return segmentTAtLength(scaledBy(coords, unit), dim, length * unit, total * unit);
  const size = hullLength(coords, dim);
  const dips = speedDips(coords, dim);
  let lo = 0, hi = 1, t = length / total;
  for (let i = 0; i < 30; i++) {
    const err = lengthOver(coords, dim, 0, t, size, dips) - length;
    if (Math.abs(err) < 1e-10 * total) break;
    if (err > 0) hi = t; else lo = t;
    const v = speed(coords, dim, t);
    let next = v > 0 ? t - err / v : NaN;
    if (!(next > lo && next < hi)) next = (lo + hi) / 2;
    t = next;
  }
  return t;
}

/** `pts` as the flat 2D coords {@link segmentLength} reads. */
export const flatPoints = (pts: readonly { x: number; y: number }[]): number[] => pts.flatMap((p) => [p.x, p.y]);
