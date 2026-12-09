/**
 * Lower SVG primitive elements (`<rect>`, `<circle>`, `<ellipse>`,
 * `<line>`, `<polyline>`, `<polygon>`) to weasel `Path` values. Each
 * helper applies an optional 2x3 affine matrix to the resulting geometry
 * so the caller can collapse `<g transform="...">` onto leaves.
 *
 * Ellipses and rounded rects use the standard 4-segment cubic Bezier
 * approximation with control offset `k = 4*(sqrt(2)-1)/3 ≈ 0.5523`.
 */

import {
  PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z,
  PathBuilder,
  transformPath,
  type Path,
} from '@weasel-js/core';
import type { Matrix } from './types';
import { IDENTITY_MATRIX } from './types';

/** Magic constant: cubic Bezier control offset for a quarter-circle of radius 1. */
const KAPPA = (4 * (Math.sqrt(2) - 1)) / 3;

/** A `<rect>` or `<ellipse>` radius pair with SVG 2's `auto` resolved: a radius
 *  missing, negative or not a number takes the other's value, or 0. */
export function autoRadii(rx: number, ry: number): [number, number] {
  const given = (r: number): number | null => (Number.isFinite(r) && r >= 0 ? r : null);
  const x = given(rx);
  const y = given(ry);
  return [x ?? y ?? 0, y ?? x ?? 0];
}

/**
 * `<rect x y width height rx ry>` → Path. The radii go through `autoRadii`,
 * then each is clamped to half its own side. No radius left gives a `RectPath`.
 */
export function rectElementToPath(
  x: number, y: number, width: number, height: number,
  rx: number, ry: number,
  m: Matrix = IDENTITY_MATRIX,
): Path {
  const [autoX, autoY] = autoRadii(rx, ry);
  const ax = Math.min(autoX, width / 2);
  const ay = Math.min(autoY, height / 2);
  if (!(ax > 0 && ay > 0)) {
    return transformPath({ kind: 'rect', x, y, width, height }, m);
  }
  const kx = KAPPA * ax;
  const ky = KAPPA * ay;
  const x2 = x + width;
  const y2 = y + height;
  const b = new PathBuilder().autoOrigin();
  b.moveTo(x + ax, y);
  b.lineTo(x2 - ax, y);
  b.curveTo(x2 - ax + kx, y, x2, y + ay - ky, x2, y + ay);
  b.lineTo(x2, y2 - ay);
  b.curveTo(x2, y2 - ay + ky, x2 - ax + kx, y2, x2 - ax, y2);
  b.lineTo(x + ax, y2);
  b.curveTo(x + ax - kx, y2, x, y2 - ay + ky, x, y2 - ay);
  b.lineTo(x, y + ay);
  b.curveTo(x, y + ay - ky, x + ax - kx, y, x + ax, y);
  b.close();
  return transformPath(b.build(), m);
}

/** `<ellipse cx cy rx ry>` → PolygonPath (4 cubic segments). */
export function ellipseToPath(
  cx: number, cy: number, rx: number, ry: number,
  m: Matrix = IDENTITY_MATRIX,
): Path {
  const kx = KAPPA * rx;
  const ky = KAPPA * ry;
  const b = new PathBuilder().autoOrigin();
  b.moveTo(cx + rx, cy);
  b.curveTo(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry);
  b.curveTo(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy);
  b.curveTo(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry);
  b.curveTo(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy);
  b.close();
  return transformPath(b.build(), m);
}

/** `<circle cx cy r>` → ellipse with rx === ry. */
export function circleToPath(
  cx: number, cy: number, r: number, m: Matrix = IDENTITY_MATRIX,
): Path {
  return ellipseToPath(cx, cy, r, r, m);
}

/** `<line x1 y1 x2 y2>` → open 2-anchor polygon. */
export function lineToPath(
  x1: number, y1: number, x2: number, y2: number,
  m: Matrix = IDENTITY_MATRIX,
): Path {
  const b = new PathBuilder().autoOrigin();
  b.moveTo(x1, y1);
  b.lineTo(x2, y2);
  return transformPath(b.build(), m);
}

const POINTS_NUMBER = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/y;
const POINTS_SEPARATOR = /\s+,?\s*|,\s*/y;

/** Parse SVG `points="x1,y1 x2,y2 ..."` to a flat list. As SVG does, a list that goes wrong keeps the pairs before
 *  the error, with a warning, and an odd number left over is dropped. */
export function parsePoints(raw: string, onWarn?: (m: string) => void): { x: number; y: number }[] {
  const nums: number[] = [];
  const end = raw.trimEnd().length;
  let at = raw.length - raw.trimStart().length;
  while (at < end) {
    let next = at;
    if (nums.length > 0) {
      POINTS_SEPARATOR.lastIndex = at;
      if (POINTS_SEPARATOR.test(raw)) next = POINTS_SEPARATOR.lastIndex;
    }
    POINTS_NUMBER.lastIndex = next;
    const m = POINTS_NUMBER.exec(raw);
    if (!m) break;
    nums.push(parseFloat(m[0]));
    at = POINTS_NUMBER.lastIndex;
  }
  if (at < end) onWarn?.(`points="${raw}" is malformed after ${nums.length} numbers; the rest is not drawn`);
  else if (nums.length % 2 === 1) onWarn?.(`points="${raw}" ends with an unpaired number, which is not drawn`);
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) out.push({ x: nums[i], y: nums[i + 1] });
  return out;
}

/** `<polyline points="...">` → open polygon. */
export function polylineToPath(
  points: readonly { x: number; y: number }[],
  m: Matrix = IDENTITY_MATRIX,
): Path {
  if (points.length === 0) {
    return { kind: 'polygon', commands: new Uint8Array(), coords: new Float32Array(), fillRule: 'nonzero' };
  }
  const b = new PathBuilder().autoOrigin();
  b.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) b.lineTo(points[i].x, points[i].y);
  return transformPath(b.build(), m);
}

/** `<polygon points="...">` → closed polygon. */
export function polygonToPath(
  points: readonly { x: number; y: number }[],
  m: Matrix = IDENTITY_MATRIX,
): Path {
  if (points.length === 0) {
    return { kind: 'polygon', commands: new Uint8Array(), coords: new Float32Array(), fillRule: 'nonzero' };
  }
  const b = new PathBuilder().autoOrigin();
  b.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) b.lineTo(points[i].x, points[i].y);
  b.close();
  return transformPath(b.build(), m);
}

// Re-export the path opcodes for any callers that want to introspect.
export { PATH_M, PATH_L, PATH_C, PATH_Q, PATH_Z };
