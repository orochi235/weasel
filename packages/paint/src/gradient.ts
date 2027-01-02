/**
 * Gradient helpers shared by renderers, editors, and exporters: telling one
 * from any other paint, blending two of its colors, and moving it between its
 * three kinds. `ramp` reads the colors along its stops.
 */

import type { ColorSpace } from './colorSpaces';
import { mixColor } from './mix';
import type { Paint, GradStop, GradientPaint, GradientKind } from './paint';

/** Narrow a paint to the gradient members of `Paint`. */
export function isGradientPaint(fill: Paint | null | undefined): fill is GradientPaint {
  if (fill == null) return false;
  return fill.kind === 'linear-gradient'
    || fill.kind === 'radial-gradient'
    || fill.kind === 'conic-gradient';
}

/**
 * Straight RGBA (0..1), one color each, `t` of the way from `from` to `to`, blended premultiplied
 * as CSS blends gradient stops: alpha is linear, and the color channels travel
 * through `space` weighted by each end's alpha, so a transparent end lends
 * opacity and no color. A hue is not weighted, as in CSS. A clear result
 * keeps the color it would have opaque, so one blended again, as a mesh's edges are, still has its hue.
 */
export function lerpPremultiplied(
  from: readonly [number, number, number, number], to: readonly [number, number, number, number],
  t: number, space: ColorSpace = 'rgb',
): [number, number, number, number] {
  return mixColor(from, to, t, space);
}

/**
 * Retarget a gradient to a different kind, preserving stops, `units`,
 * `interpolate`, `hue`, and `opacity`. Linear carries a segment; radial and conic carry a center.
 * Converting between them keeps the center fixed and reads the radius /
 * angle off the segment. Radial and conic keep each other's `transform`; a linear
 * gradient takes it into its segment.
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
    interpolate: paint.interpolate, hue: paint.hue, opacity: paint.opacity,
  };
  const { center, radius, angle } = gradientGeometry(paint);
  const transform = paint.kind === 'linear-gradient' ? undefined : paint.transform;

  if (kind === 'linear-gradient') {
    const [a, b, c, d] = transform ?? [1, 0, 0, 1];
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    const dx = a * x + c * y;
    const dy = b * x + d * y;
    return {
      kind: 'linear-gradient',
      from: { x: center.x - dx, y: center.y - dy },
      to: { x: center.x + dx, y: center.y + dy },
      ...common,
    };
  }
  const shape = transform === undefined ? common : { ...common, transform };
  if (kind === 'radial-gradient') {
    return { kind: 'radial-gradient', center, radius, ...shape };
  }
  return { kind: 'conic-gradient', center, angle, ...shape };
}

/**
 * Center / radius / angle for any gradient kind. For a linear gradient the
 * center is the segment midpoint, the radius is half its length, and the
 * angle is its direction. A radial or conic gradient's are those its
 * `transform` is applied to.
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
