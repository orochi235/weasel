import type { Box } from './box';
import { lerp } from './scalar';

/** Cubic Bezier point at parameter t (de Casteljau / Bernstein form). */
export function cubicEvalAt(
  x0: number, y0: number, x1: number, y1: number,
  x2: number, y2: number, x3: number, y3: number, t: number,
): [number, number] {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [
    a * x0 + b * x1 + c * x2 + d * x3,
    a * y0 + b * y1 + c * y2 + d * y3,
  ];
}

/**
 * Degree-elevate a quadratic (q0, ctrl, q1) to a cubic. Returns the two
 * cubic control points [c1x, c1y, c2x, c2y]; the cubic endpoints equal the
 * quadratic endpoints. c1 = q0 + 2/3(ctrl-q0), c2 = q1 + 2/3(ctrl-q1).
 */
export function elevateQuadraticToCubic(
  q0x: number, q0y: number, cx: number, cy: number, q1x: number, q1y: number,
): [number, number, number, number] {
  return [
    q0x + (2 / 3) * (cx - q0x),
    q0y + (2 / 3) * (cy - q0y),
    q1x + (2 / 3) * (cx - q1x),
    q1y + (2 / 3) * (cy - q1y),
  ];
}

/**
 * Real roots of `a t² + b t + c`, in no particular order. Solved in the form
 * that never subtracts nearly equal numbers, so a coefficient `a` that is only
 * rounding (a quadratic elevated to a cubic) still gives the root it has. A
 * double root comes back once.
 */
export function quadraticRoots(a: number, b: number, c: number): number[] {
  if (a === 0) return b === 0 ? [] : [-c / b];
  const disc = b * b - 4 * a * c;
  if (disc < 0) return [];
  if (disc === 0) return [-b / (2 * a)];
  const q = -0.5 * (b + (b < 0 ? -1 : 1) * Math.sqrt(disc));
  return [q / a, c / q];
}

/** The parameters in (0, 1) where the coordinate with controls `p0..p3` is stationary,
 *  including pauses without a change in direction. See `segmentExtremaTs` for turns only. */
export function cubicAxisExtremaTs(p0: number, p1: number, p2: number, p3: number): number[] {
  // B'(t)=0 → quadratic a t² + b t + c = 0 with:
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = -p0 + p1;
  return quadraticRoots(a, b, c).filter((t) => t > 0 && t < 1);
}

/** Tight AABB of a cubic, evaluating only extrema that lie on the curve. */
export function cubicBounds(
  x0: number, y0: number, x1: number, y1: number,
  x2: number, y2: number, x3: number, y3: number,
): Box {
  let minX = Math.min(x0, x3), maxX = Math.max(x0, x3);
  let minY = Math.min(y0, y3), maxY = Math.max(y0, y3);
  for (const t of cubicAxisExtremaTs(x0, x1, x2, x3)) {
    const [ex] = cubicEvalAt(x0, y0, x1, y1, x2, y2, x3, y3, t);
    if (ex < minX) minX = ex;
    if (ex > maxX) maxX = ex;
  }
  for (const t of cubicAxisExtremaTs(y0, y1, y2, y3)) {
    const [, ey] = cubicEvalAt(x0, y0, x1, y1, x2, y2, x3, y3, t);
    if (ey < minY) minY = ey;
    if (ey > maxY) maxY = ey;
  }
  return [minX, minY, maxX, maxY];
}

/** Quadratic Bezier point at parameter t (Bernstein form). */
export function quadraticEvalAt(
  x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, t: number,
): [number, number] {
  const u = 1 - t;
  const a = u * u, b = 2 * u * t, c = t * t;
  return [a * x0 + b * x1 + c * x2, a * y0 + b * y1 + c * y2];
}

/** A line segment's coords: start, end. */
export type LineCoords = [number, number, number, number];
/** A quadratic Bezier's coords: start, control, end. */
export type QuadraticCoords = [number, number, number, number, number, number];
/** A cubic Bezier's coords: start, two controls, end. */
export type CubicCoords = [number, number, number, number, number, number, number, number];

/**
 * Split a cubic at parameter t (de Casteljau). The two halves share the point
 * at t and together trace the original exactly. A t outside [0, 1] splits the
 * curve's polynomial extension.
 */
export function splitCubicAt(
  x0: number, y0: number, x1: number, y1: number,
  x2: number, y2: number, x3: number, y3: number, t: number,
): [CubicCoords, CubicCoords] {
  const ax = lerp(x0, x1, t), ay = lerp(y0, y1, t);
  const bx = lerp(x1, x2, t), by = lerp(y1, y2, t);
  const cx = lerp(x2, x3, t), cy = lerp(y2, y3, t);
  const dx = lerp(ax, bx, t), dy = lerp(ay, by, t);
  const ex = lerp(bx, cx, t), ey = lerp(by, cy, t);
  const mx = lerp(dx, ex, t), my = lerp(dy, ey, t);
  return [[x0, y0, ax, ay, dx, dy, mx, my], [mx, my, ex, ey, cx, cy, x3, y3]];
}

/** Split a quadratic at parameter t (de Casteljau). See {@link splitCubicAt}. */
export function splitQuadraticAt(
  x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, t: number,
): [QuadraticCoords, QuadraticCoords] {
  const ax = lerp(x0, x1, t), ay = lerp(y0, y1, t);
  const bx = lerp(x1, x2, t), by = lerp(y1, y2, t);
  const mx = lerp(ax, bx, t), my = lerp(ay, by, t);
  return [[x0, y0, ax, ay, mx, my], [mx, my, bx, by, x2, y2]];
}

/** Split a line segment at parameter t. See {@link splitCubicAt}. */
export function splitLineAt(
  x0: number, y0: number, x1: number, y1: number, t: number,
): [LineCoords, LineCoords] {
  const mx = lerp(x0, x1, t), my = lerp(y0, y1, t);
  return [[x0, y0, mx, my], [mx, my, x1, y1]];
}
