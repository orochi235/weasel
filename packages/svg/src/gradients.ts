/**
 * What SVG gradients and weasel's gradient paints share in both directions —
 * the private namespace, the interpolation attributes — and the
 * `<linearGradient>` / `<radialGradient>` / `<wzl:conicGradient>` a gradient
 * paint is written as. Reading them back is `readGradients`.
 */

import { nativeSvgSpace } from '@weasel-js/paint-kinds';
import type { GradientPaint, Paint, PaintUnits } from '@weasel-js/core';
import { stopsXml } from './gradientStops';
import { trimNumber } from './transform';

import { WEASEL_NS_PREFIX } from './svgTag';

export { WEASEL_NS, WEASEL_NS_PREFIX } from './svgTag';

/**
 * The spaces `interpolate` can name, as SVG spells them. SVG's own
 * `color-interpolation` carries `sRGB` and `linearRGB` only, so anything
 * perceptual goes out as a namespaced attribute a foreign renderer ignores —
 * which leaves it interpolating in sRGB. That is a shifted midpoint rather
 * than a lost paint, so these gradients keep their native element and take no
 * fallback color.
 */
const INTERPOLATE_SPACES = new Set(['rgb', 'oklab', 'oklch']);

/** The `wzl:interpolate` attribute a gradient needs, or `''` for the sRGB
 *  default every other renderer already assumes. */
function interpolateAttr(space: string | undefined): string {
  if (nativeSvgSpace(space)) return '';
  return ` ${WEASEL_NS_PREFIX}:interpolate="${space}"`;
}

/** The `wzl:hue` attribute of a gradient whose hue goes the longer way around, or `''`. */
function hueAttr(hue: GradientPaint['hue']): string {
  return hue === 'longer' ? ` ${WEASEL_NS_PREFIX}:hue="longer"` : '';
}

/** Whether any gradient in the document names a space or a hue direction SVG
 *  cannot, so the root has to declare the namespace the attribute is written in. */
export function usesInterpolateAttr(paint: Paint): boolean {
  const { interpolate: space, hue } = paint as { interpolate?: string; hue?: string };
  return hue === 'longer' || !nativeSvgSpace(space) && INTERPOLATE_SPACES.has(space!);
}

/** `PaintUnits` → SVG `gradientUnits`. `'screen'` (the kit's default, and
 *  a viewport-fixed wash) has no SVG analog at all; it lowers to user space,
 *  which at least puts the paint somewhere the geometry is. */
function gradientUnitsAttr(units: PaintUnits | undefined): string {
  return units === 'bounds' ? 'objectBoundingBox' : 'userSpaceOnUse';
}

export function gradientXml(id: string, paint: Paint): string {
  if (paint.kind === 'linear-gradient') {
    const stops = stopsXml(paint.stops, paint.interpolate);
    return (
      `<linearGradient id="${id}" gradientUnits="${gradientUnitsAttr(paint.units)}" ` +
      `x1="${trimNumber(paint.from.x)}" y1="${trimNumber(paint.from.y)}" ` +
      `x2="${trimNumber(paint.to.x)}" y2="${trimNumber(paint.to.y)}"` +
      `${interpolateAttr(paint.interpolate)}${hueAttr(paint.hue)}>${stops}</linearGradient>`
    );
  }
  if (paint.kind === 'conic-gradient') {
    const stops = stopsXml(paint.stops, paint.interpolate);
    const P = WEASEL_NS_PREFIX;
    return (
      `<${P}:conicGradient id="${id}" gradientUnits="${gradientUnitsAttr(paint.units)}" ` +
      `cx="${trimNumber(paint.center.x)}" cy="${trimNumber(paint.center.y)}" ` +
      `angle="${trimNumber(paint.angle)}"` +
      `${interpolateAttr(paint.interpolate)}${hueAttr(paint.hue)}>${stops}</${P}:conicGradient>`
    );
  }
  if (paint.kind === 'radial-gradient') {
    const stops = stopsXml(paint.stops, paint.interpolate);
    return (
      `<radialGradient id="${id}" gradientUnits="${gradientUnitsAttr(paint.units)}" ` +
      `cx="${trimNumber(paint.center.x)}" cy="${trimNumber(paint.center.y)}" ` +
      `r="${trimNumber(paint.radius)}"` +
      `${interpolateAttr(paint.interpolate)}${hueAttr(paint.hue)}>${stops}</radialGradient>`
    );
  }
  return '';
}
