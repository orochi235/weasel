/**
 * Gradient helpers shared by renderers, editors and exporters: reading a
 * color out of a stop list, and moving a gradient between its three kinds.
 */

import { parseColor, rgbaToHex } from './color';
import { lerpColorArray, type ColorSpace } from './colorSpaces';
import type { Paint, GradStop, GradientPaint, GradientKind } from './paint';
import { lerp } from './scalar';

/** A stop with its color already parsed to 0..1 RGBA. */
export interface ResolvedGradientStop {
  offset: number;
  rgba: readonly [number, number, number, number];
}

/** How many steps stand in for a ramp in another space as plain sRGB stops: enough that a hue arc reads as a curve. */
export const RAMP_SAMPLES = 24;

/** Narrow a paint to the gradient members of `Paint`. */
export function isGradientPaint(fill: Paint | null | undefined): fill is GradientPaint {
  if (fill == null) return false;
  return fill.kind === 'linear-gradient'
    || fill.kind === 'radial-gradient'
    || fill.kind === 'conic-gradient';
}

/**
 * Sort a stop list by offset and parse each color to 0..1 RGBA, so a caller
 * sampling many positions parses each color once. Colors go through
 * `parseColor`, so any CSS color the kit understands is a legal stop, not
 * just hex.
 */
export function resolveGradientStops(stops: readonly GradStop[]): ResolvedGradientStop[] {
  return [...stops]
    .sort((a, b) => a.offset - b.offset)
    .map((s) => ({ offset: s.offset, rgba: parseColor(s.color) }));
}

/**
 * RGBA (0..1) at position `t` along resolved stops: flat extension past
 * either end, interpolation between neighbors in `space`, alpha included.
 * The single definition of what a stop list means; a second implementation
 * is a gradient that paints differently from its own swatch.
 *
 * `space` is a gradient's `interpolate`. Alpha is linear in every space —
 * only the color channels travel through OKLab or OKLCh, premultiplied by
 * alpha as in CSS, so a transparent stop lends its neighbor opacity and no
 * color, though an OKLCh hue still turns toward it. Returns transparent black
 * for an empty list; a NaN `t` reads as the first stop.
 */
export function sampleResolvedStops(
  stops: readonly ResolvedGradientStop[], t: number, space: ColorSpace = 'rgb',
): readonly [number, number, number, number] {
  if (stops.length === 0) return TRANSPARENT;
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (!(t >= first.offset)) return first.rgba;
  if (t >= last.offset) return last.rgba;

  // At an offset several stops share, a hard color break, the last of them wins, as in CSS.
  for (let i = 0; i < stops.length - 1; i++) {
    const lo = stops[i];
    const hi = stops[i + 1];
    if (t < lo.offset || t >= hi.offset) continue;
    if (t === lo.offset) return lo.rgba;
    return lerpPremultiplied(lo.rgba, hi.rgba, (t - lo.offset) / (hi.offset - lo.offset), space);
  }
  return last.rgba;
}

/**
 * Straight RGBA (0..1), one color each, `t` of the way from `from` to `to`, blended premultiplied
 * as CSS blends gradient stops: alpha is linear, and the color channels travel
 * through `space` weighted by each end's alpha, so a transparent end lends
 * opacity and no color. An OKLCh hue is not weighted, as in CSS.
 */
export function lerpPremultiplied(
  from: readonly number[], to: readonly number[], t: number, space: ColorSpace = 'rgb',
): [number, number, number, number] {
  const a = lerp(from[3], to[3], t);
  // Dividing the premultiplied blend by `a` is a plain blend at this weight.
  const weight = a > 0 ? (to[3] * t) / a : t;
  const [r, g, b] = lerpColorArray(from, to, weight, space, t);
  return [r, g, b, a];
}

const TRANSPARENT: readonly [number, number, number, number] = [0, 0, 0, 0];

/**
 * Color at position `t` (0..1) along a stop list, as a hex string — the same
 * sampling the GL ramp texture bakes, so an editor track and the painted
 * gradient cannot disagree.
 *
 * Returns transparent black (`#00000000`) for an empty list.
 */
export function sampleGradientStops(
  stops: readonly GradStop[], t: number, space: ColorSpace = 'rgb',
): string {
  return rgbaToHex(sampleResolvedStops(resolveGradientStops(stops), t, space));
}

/**
 * Retarget a gradient to a different kind, preserving stops, `units` and
 * `opacity`. Linear carries a segment; radial and conic carry a center.
 * Converting between them keeps the center fixed and reads the radius /
 * angle off the segment.
 *
 * Lossy in both directions: a radial gradient stores no angle, so a round
 * trip through one leaves the segment horizontal; a conic stores no radius,
 * so a round trip through one resets the segment's length. An editor that
 * wants a kind switch to be undoable should keep the original paint rather
 * than converting back.
 */
export function withGradientKind(paint: GradientPaint, kind: GradientKind): GradientPaint {
  if (paint.kind === kind) return paint;
  const common = {
    stops: paint.stops, units: paint.units,
    interpolate: paint.interpolate, opacity: paint.opacity,
  };
  const { center, radius, angle } = gradientGeometry(paint);

  if (kind === 'linear-gradient') {
    const dx = Math.cos(angle) * radius;
    const dy = Math.sin(angle) * radius;
    return {
      kind: 'linear-gradient',
      from: { x: center.x - dx, y: center.y - dy },
      to: { x: center.x + dx, y: center.y + dy },
      ...common,
    };
  }
  if (kind === 'radial-gradient') {
    return { kind: 'radial-gradient', center, radius, ...common };
  }
  return { kind: 'conic-gradient', center, angle, ...common };
}

/**
 * Center / radius / angle for any gradient kind. For a linear gradient the
 * center is the segment midpoint, the radius is half its length, and the
 * angle is its direction.
 */
export function gradientGeometry(paint: GradientPaint): {
  center: { x: number; y: number };
  radius: number;
  angle: number;
} {
  if (paint.kind === 'linear-gradient') {
    const dx = paint.to.x - paint.from.x;
    const dy = paint.to.y - paint.from.y;
    return {
      center: { x: (paint.from.x + paint.to.x) / 2, y: (paint.from.y + paint.to.y) / 2 },
      radius: Math.hypot(dx, dy) / 2,
      angle: Math.atan2(dy, dx),
    };
  }
  if (paint.kind === 'radial-gradient') {
    return { center: paint.center, radius: paint.radius, angle: 0 };
  }
  return { center: paint.center, radius: conicArmRadius(paint.units), angle: paint.angle };
}

/**
 * Conic gradients carry no radius, but converting one to a linear or radial
 * gradient needs a non-zero length to build from. Unit-dependent: `'bounds'`
 * geometry runs `0..1` across the box, so a pixel-flavored default there
 * means fifty times it.
 */
function conicArmRadius(units: GradientPaint['units']): number {
  return units === 'bounds' ? 0.5 : 50;
}

/**
 * A gradient spanning a box left edge to right edge through its vertical
 * center (linear) or filling it (radial / conic) — a starting geometry when
 * only the shape's bounds are known. In `'bounds'` units the geometry is in
 * fractions of the painted node's box, so it spans that box whatever `bounds`
 * is.
 */
export function gradientForBounds(
  kind: GradientKind,
  bounds: { x: number; y: number; width: number; height: number },
  stops: GradStop[],
  units?: GradientPaint['units'],
): GradientPaint {
  const box = units === 'bounds' ? { x: 0, y: 0, width: 1, height: 1 } : bounds;
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  if (kind === 'linear-gradient') {
    return {
      kind: 'linear-gradient',
      from: { x: box.x, y: center.y },
      to: { x: box.x + box.width, y: center.y },
      stops,
      units,
    };
  }
  if (kind === 'radial-gradient') {
    return {
      kind: 'radial-gradient',
      center,
      radius: Math.max(box.width, box.height) / 2,
      stops,
      units,
    };
  }
  return { kind: 'conic-gradient', center, angle: 0, stops, units };
}
