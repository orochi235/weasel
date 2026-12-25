import { GLYPHS } from './glyphs';
import type { CursorSpec } from './resolve';
import type { CursorGlyph } from './types';

/** What a brush's radius is measured in: screen px, or world units that follow the zoom. */
export type BrushRingUnit = 'px' | 'world';

/**
 * The `brush` ring cursor drawn `radius` in radius: in CSS px for `'px'`, or in
 * world units for `'world'`, which paints it so it follows the zoom. A px size is not rounded, and is at least one
 * pixel: a radius of 0 is a one-pixel ring in either unit. Throws a `RangeError` for an infinite radius, either sign, and for one whose
 * size, in px or at a zoom of 1, overflows to infinity, as `bakeCursor` refuses an infinite size, rather than draw it at the default.
 * A negative or NaN radius does not throw: `resolveCursor` draws that ring at the default size.
 */
export function brushRing(radius: number, unit: BrushRingUnit = 'px'): CursorSpec {
  const refuse = (): never => { throw new RangeError(`brushRing: a radius of ${radius} cannot be drawn`); };
  if (radius === Infinity || radius === -Infinity) refuse();
  const glyph: CursorGlyph = GLYPHS.brush;
  const ring = glyph.radius ?? glyph.box / 2;
  if (unit === 'world' && radius !== 0 && !Number.isNaN(radius)) {
    if (!Number.isFinite(radius * (glyph.box / ring))) refuse();
    return { glyph: 'brush', worldRadius: radius, fallback: 'crosshair' };
  }
  // Unrounded, so the ring is the radius asked for on either tier; at least a pixel, so a tiny brush is not drawn at
  // the default size.
  const exact = (radius * glyph.box) / ring;
  const size = radius >= 0 ? Math.max(1, exact) : exact;
  if (size === Infinity || size === -Infinity) refuse();
  return { glyph: 'brush', size, fallback: 'crosshair' };
}
