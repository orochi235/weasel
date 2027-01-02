/**
 * The paint, stroke and transform readings every mapped object shares. Each returns undefined for
 * what an `.lbx` object cannot state, and the command goes to the rasterizer instead.
 */
import type { GlMat3 } from '@weasel-js/geom';
import { lossesOf } from '@weasel-js/registry';
import { DEFAULT_MITER_LIMIT, hasMarker, isSolidPaint, parseColor, resolveScreenLength, rgbaToHex, type CommandStroke, type Fill } from '@weasel-js/paint';
import { STROKE } from './coverage';

/** The transform and opacity a command draws under. */
export interface DrawState {
  transform: GlMat3;
  paintFrame?: GlMat3;
  alpha: number;
}

/** An axis-aligned scale and offset with no flip, or undefined for a rotation, skew or mirror. */
export interface AxisMap {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
}

const EPS = 1e-6;

/** Whether `m` is finite and maps each axis onto itself, mirrored or not. */
export function keepsAxes(m: GlMat3): boolean {
  if (![m[0], m[1], m[3], m[4], m[6], m[7]].every((v) => Number.isFinite(v))) return false;
  return Math.abs(m[1]!) <= EPS && Math.abs(m[3]!) <= EPS;
}

export function axisMap(m: GlMat3): AxisMap | undefined {
  if (!keepsAxes(m) || m[0]! <= 0 || m[4]! <= 0) return undefined;
  return { sx: m[0]!, sy: m[4]!, tx: m[6]!, ty: m[7]! };
}

/** One scale for both axes, which a stroke width or a font size needs. */
export function uniformScale(map: AxisMap): number | undefined {
  return Math.abs(map.sx - map.sy) <= EPS * Math.max(map.sx, map.sy) ? map.sx : undefined;
}

/** A field's solid color: `null` for none, undefined for a paint `.lbx` cannot carry. */
type Solid = string | null | undefined;

/** `#rrggbb` for a color painted fully opaque, `null` for one painted fully transparent, which paints nothing, or
 *  undefined between: `.lbx` objects have no opacity. */
function opaqueHex(color: string, opacity: number): Solid {
  const [r, g, b, a] = parseColor(color);
  const ink = a * opacity;
  if (ink <= 0) return null;
  if (!(Math.abs(ink - 1) <= 1e-3)) return undefined;
  return rgbaToHex([r, g, b]);
}

export function fillColor(fill: Fill | null | undefined, alpha: number): Solid {
  if (fill?.paint === undefined) return null;
  if (!isSolidPaint(fill.paint)) return undefined;
  return opaqueHex(fill.paint.color, (fill.paint.opacity ?? 1) * alpha);
}

/** A solid stroke with nothing past a width, a cap and a join: its color and width in page units. */
export interface PlainStroke {
  color: string;
  width: number;
  cap: 'butt' | 'round' | 'square';
  join: 'miter' | 'round' | 'bevel';
  miterLimit: number;
  align: 'center' | 'inner' | 'outer';
}

/** Whether a corner whose miter is `ratio` stroke widths long is drawn mitered, not beveled or rounded. */
export function mitersAt(stroke: PlainStroke, ratio: number): boolean {
  return stroke.join === 'miter' && ratio <= stroke.miterLimit;
}

export function plainStroke(stroke: CommandStroke | undefined, alpha: number, scale: number): PlainStroke | null | undefined {
  if (stroke?.paint === undefined) return null;
  if (!isSolidPaint(stroke.paint)) return undefined;
  const color = opaqueHex(stroke.paint.color, (stroke.paint.opacity ?? 1) * alpha);
  // A pen that paints nothing is no pen, whatever its dashes say; its heads are `drawsOnlyHeads`' to judge.
  if (color === null && !hasMarker(stroke)) return null;
  if (!color || lossesOf(STROKE, stroke).length > 0) return undefined;
  const width = resolveScreenLength(stroke.width ?? 1, scale) * scale;
  if (!(width > 0)) return null;
  if (!Number.isFinite(width)) return undefined;
  return { color, width, cap: stroke.cap ?? 'butt', join: stroke.join ?? 'miter', miterLimit: stroke.miterLimit ?? DEFAULT_MITER_LIMIT, align: stroke.align ?? 'center' };
}
