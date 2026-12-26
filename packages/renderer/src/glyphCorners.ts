import type { GlyphPxPerUv } from '@weasel-js/font';
import type { GlMat3 } from '@weasel-js/geom';
import { glyphTurn } from '@weasel-js/text';

/**
 * Write the corners of the glyph quad at `at` in `quads` (a group's
 * `quadData`), moved by `(ox, oy)`, into `out` as `x y` pairs: top left, top
 * right, bottom right, bottom left. A synthetic oblique leans them about the
 * baseline by `tanItalic`, 0 for an upright face, and the glyph's own turn then
 * rotates them about its pen.
 */
export function glyphCorners(
  quads: ArrayLike<number>, at: number, ox: number, oy: number, tanItalic: number, out: number[],
): void {
  const x0 = quads[at] + ox, y0 = quads[at + 1] + oy, x1 = quads[at + 2] + ox, y1 = quads[at + 3] + oy;
  const baselineY = quads[at + 8] + oy;
  // Above-baseline corners (lower y in screen coords) lean further right.
  const top = (baselineY - y0) * tanItalic;
  const bottom = (baselineY - y1) * tanItalic;
  out[0] = x0 + top; out[1] = y0;
  out[2] = x1 + top; out[3] = y0;
  out[4] = x1 + bottom; out[5] = y1;
  out[6] = x0 + bottom; out[7] = y1;
  const rotate = quads[at + 10];
  if (!rotate) return;
  const [cos, sin] = glyphTurn(rotate);
  const px = quads[at + 9] + ox;
  for (let k = 0; k < 8; k += 2) {
    const dx = out[k] - px, dy = out[k + 1] - baselineY;
    out[k] = px + dx * cos - dy * sin;
    out[k + 1] = baselineY + dx * sin + dy * cos;
  }
}

/** A glyph quad as `placeGlyph` stages it: its corners in screen space, in
 *  `glyphCorners`' order, and its atlas rectangle as `u0 v0 u1 v1`. */
export interface PlacedGlyph { xy: number[]; uv: number[] }

const GROWN: number[] = new Array<number>(11).fill(0);

/** Device pixels to the CSS pixel along each axis, as `deviceScaleOf` gives them: the drawing buffer rounds each side
 *  on its own. */
export interface AxisScale { readonly x: number; readonly y: number }

/**
 * The glyph quad at `at` in `quads`, placed as `glyphCorners` places it and
 * mapped through `m`, grown by `grow` device pixels on every side, its atlas
 * rectangle with it. `scale` takes screen units to device pixels along each
 * axis. The growth is measured across each pair of opposite edges in device
 * pixels, so a turned or sheared quad grows by the same distance as an
 * upright one, whichever axis its edges lie along.
 */
export function placeGlyph(
  quads: ArrayLike<number>, at: number, ox: number, oy: number, tanItalic: number, m: GlMat3,
  grow: number, scale: AxisScale, out: PlacedGlyph,
): void {
  const c = out.xy;
  glyphCorners(quads, at, ox, oy, tanItalic, c);
  mapCorners(m, c);
  const uv = out.uv;
  for (let k = 0; k < 4; k++) uv[k] = quads[at + 4 + k];
  if (grow <= 0) return;
  // The parallelogram's area over each side is the distance between the sides opposite it. In device pixels the
  // area is `sx * sy` times the screen one and a side (dx, dy) is `sx * hypot(dx, r * dy)` long, `r = sy / sx`,
  // so the growth below is the device one taken back to screen units.
  const area = Math.abs((c[2] - c[0]) * (c[7] - c[1]) - (c[3] - c[1]) * (c[6] - c[0]));
  if (area === 0) return;
  const r = scale.y / scale.x, perSy = grow / scale.y;
  const w = quads[at + 2] - quads[at], h = quads[at + 3] - quads[at + 1];
  const gx = (perSy * w * Math.hypot(c[6] - c[0], r * (c[7] - c[1]))) / area;
  const gy = (perSy * h * Math.hypot(c[2] - c[0], r * (c[3] - c[1]))) / area;
  for (let k = 0; k < 11; k++) GROWN[k] = quads[at + k];
  GROWN[0] -= gx; GROWN[2] += gx; GROWN[1] -= gy; GROWN[3] += gy;
  const du = ((uv[2] - uv[0]) * gx) / w, dv = ((uv[3] - uv[1]) * gy) / h;
  uv[0] -= du; uv[2] += du; uv[1] -= dv; uv[3] += dv;
  glyphCorners(GROWN, 0, ox, oy, tanItalic, c);
  mapCorners(m, c);
}

function mapCorners(m: GlMat3, c: number[]): void {
  for (let k = 0; k < 8; k += 2) {
    const x = c[k], y = c[k + 1];
    c[k] = m[0] * x + m[3] * y + m[6];
    c[k + 1] = m[1] * x + m[4] * y + m[7];
  }
}

/**
 * The layer units the glyph quad at `at` in `quads` moves per unit of texture
 * coordinate, as `glyphCorners` places it: `[ux, uy, vx, vy]`, with the
 * oblique and the glyph's turn.
 */
export function glyphUvAxes(quads: ArrayLike<number>, at: number, tanItalic: number): GlyphPxPerUv {
  const perU = (quads[at + 2] - quads[at]) / (quads[at + 6] - quads[at + 4]);
  const perV = (quads[at + 3] - quads[at + 1]) / (quads[at + 7] - quads[at + 5]);
  const [cos, sin] = glyphTurn(quads[at + 10]);
  const vx = -tanItalic * perV;
  return [cos * perU, sin * perU, cos * vx - sin * perV, sin * vx + cos * perV];
}

/** `axes`, a glyph's layer units per unit of texture coordinate, as device
 *  pixels through `m` at `scale`, its x components by the x scale and its y
 *  ones by the y scale: what `glyphNeedsArea` takes. */
export function screenUvAxes(m: GlMat3, scale: AxisScale, axes: GlyphPxPerUv): GlyphPxPerUv {
  const [ux, uy, vx, vy] = axes;
  const sx = scale.x, sy = scale.y;
  return [
    sx * (m[0] * ux + m[3] * uy), sy * (m[1] * ux + m[4] * uy),
    sx * (m[0] * vx + m[3] * vy), sy * (m[1] * vx + m[4] * vy),
  ];
}
