/**
 * 2D affine transforms in canvas/DOMMatrix order: [a, b, c, d, e, f].
 *   x' = a·x + c·y + e
 *   y' = b·x + d·y + f
 * Represented as a readonly 6-tuple (f64). The affine tier of the kernel.
 *
 * `glMat3.ts` beside this file holds the renderer's matrix: a 9-element
 * column-major array (a full 3×3) laid out for `uniformMatrix3fv`. Its
 * *logical element order* is identical to ours.
 */
import { invertible } from './scalar';

/** `[a, b, c, d, e, f]`: `x' = a·x + c·y + e`, `y' = b·x + d·y + f`. */
export type Affine = readonly [number, number, number, number, number, number];

/** The transform that leaves a point where it is. */
export function identity(): Affine {
  return [1, 0, 0, 1, 0, 0];
}

/** A pure translation by `(tx, ty)`. */
export function translate(tx: number, ty: number): Affine {
  return [1, 0, 0, 1, tx, ty];
}

/** A pure scale about the origin. Scale about another point by composing
 *  `translate(cx, cy) · scale(sx, sy) · translate(-cx, -cy)` with `multiply`. */
export function scale(sx: number, sy: number): Affine {
  return [sx, 0, 0, sy, 0, 0];
}

/** A pure rotation about the origin, in radians, clockwise in canvas
 *  coordinates (y down). */
export function rotate(rad: number): Affine {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, s, -s, c, 0, 0];
}

/** Compose: result applies `n` first, then `m` (m·n). */
export function multiply(m: Affine, n: Affine): Affine {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/** Inverse, or null when the matrix is singular, non-finite, or too ill-conditioned to invert meaningfully
 *  (`invertible`). */
export function invert(m: Affine): Affine | null {
  const id = 1 / (m[0] * m[3] - m[1] * m[2]);
  const a = m[3] * id;
  const b = -m[1] * id;
  const c = -m[2] * id;
  const d = m[0] * id;
  // Translation never costs an inverse its precision, so only the linear part is judged.
  const norm = Math.max(Math.abs(m[0]) + Math.abs(m[1]), Math.abs(m[2]) + Math.abs(m[3]));
  if (!invertible(norm, Math.max(Math.abs(a) + Math.abs(b), Math.abs(c) + Math.abs(d)))) return null;
  if (!Number.isFinite(m[4]) || !Number.isFinite(m[5])) return null;
  return [a, b, c, d, -(m[4] * a + m[5] * c), -(m[4] * b + m[5] * d)];
}

/** Apply to a point, returning a tuple. Cold-path use; hot loops inline. */
export function transformPoint(m: Affine, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/** The factor taking an extent of `from` to one of `to`: 1 where there is none to read, `from` being 0, or so
 *  small (subnormal) that the ratio overflows, so a collapsed axis keeps its scale rather than turning infinite. */
export function extentScale(from: number, to: number): number {
  const k = to / from;
  return from !== 0 && Number.isFinite(k) ? k : 1;
}

/** Affine that maps source rect (sx,sy,sw,sh) onto destination rect (dx,dy,dw,dh). */
export function rectToRect(
  sx: number, sy: number, sw: number, sh: number,
  dx: number, dy: number, dw: number, dh: number,
): Affine {
  const kx = extentScale(sw, dw);
  const ky = extentScale(sh, dh);
  // translate(dx,dy) · scale(kx,ky) · translate(-sx,-sy)
  return [kx, 0, 0, ky, dx - sx * kx, dy - sy * ky];
}

/** Rotation by `rad` about pivot (cx,cy): translate(c)·rotate·translate(-c). */
export function rotateAboutPoint(cx: number, cy: number, rad: number): Affine {
  return multiply(translate(cx, cy), multiply(rotate(rad), translate(-cx, -cy)));
}

/**
 * Apply an affine to an interleaved coord stream, returning a fresh f64
 * buffer. Command codes are unaffected — for a Bezier the transformed control
 * points define the transformed curve exactly (affine invariance), so callers
 * pass `path.coords` straight through and keep `path.commands` as-is.
 */
export function transformCoords(m: Affine, coords: ArrayLike<number>): Float64Array {
  const out = new Float64Array(coords.length);
  const a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5];
  for (let i = 0; i + 1 < coords.length; i += 2) {
    const x = coords[i], y = coords[i + 1];
    out[i] = a * x + c * y + e;
    out[i + 1] = b * x + d * y + f;
  }
  return out;
}

/** `sqrt(|det|)`: the factor a length takes under `m`, exact when `m` scales
 *  both axes alike. */
export function uniformScaleOf(m: Affine): number {
  return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
}

/** Does `m` scale one axis more than the other, or skew? */
export function isNonUniform(m: Affine): boolean {
  const [a, b, c, d] = m;
  const n = Math.hypot(a, b, c, d);
  // A similarity's columns are perpendicular and equally long.
  return Math.abs(a * c + b * d) > 1e-4 * n * n
    || Math.abs(Math.hypot(a, b) - Math.hypot(c, d)) > 1e-4 * n;
}
