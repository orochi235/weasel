/**
 * What SVG gradients and weasel's gradient paints share in both directions —
 * the private namespace, the blend's attributes — and the
 * `<linearGradient>` / `<radialGradient>` / `<wzl:conicGradient>` a gradient
 * paint is written as. Reading them back is `readGradients`.
 */

import { nativeSvgSpace } from '@weasel-js/paint-kinds';
import { isGradientPaint, type Paint, type PaintUnits } from '@weasel-js/core';
import { stopsXml, writtenRamp, type WrittenRamp } from './gradientStops';
import { WEASEL_NS_PREFIX } from '../read/svgTag';
import { formatMatrix, trimNumber } from '../geometry/transform';
import type { Matrix } from '../types';

export { WEASEL_NS, WEASEL_NS_PREFIX } from '../read/svgTag';

/**
 * The attributes of a gradient's blend. SVG's own `color-interpolation` carries `sRGB` and `linearRGB` only, so
 * `'srgb-linear'` is written there too, for a renderer that reads it. Every other space SVG cannot state, and the
 * private attributes carry each one: namespaced, so a foreign renderer ignores them, which leaves it blending in
 * sRGB. That is a shifted midpoint rather than a lost paint, so these gradients keep their native element and take
 * no fallback color.
 */
function rampAttrs({ interpolate, hue }: WrittenRamp): string {
  return (nativeSvgSpace(interpolate) ? '' : ` ${WEASEL_NS_PREFIX}:interpolate="${interpolate}"`)
    + (interpolate === 'srgb-linear' ? ' color-interpolation="linearRGB"' : '')
    + (hue === 'longer' ? ` ${WEASEL_NS_PREFIX}:hue="longer"` : '');
}

/** Whether `paint` is a gradient written with an attribute in weasel's namespace, a stop's `wzl:ease` included, so
 *  the root has to declare it. */
export function usesRampAttrs(paint: Paint): boolean {
  if (!isGradientPaint(paint)) return false;
  const ramp = writtenRamp(paint);
  return rampAttrs(ramp) !== '' || ramp.stops.some((stop) => stop.ease !== undefined);
}

/** `PaintUnits` → SVG `gradientUnits`. `'screen'` (the kit's default, and
 *  a viewport-fixed wash) has no SVG analog at all; it lowers to user space,
 *  which at least puts the paint somewhere the geometry is. */
function gradientUnitsAttr(units: PaintUnits | undefined): string {
  return units === 'bounds' ? 'objectBoundingBox' : 'userSpaceOnUse';
}

/** The attributes of a gradient held in the document's space under its element's frame (`SvgPaint.held`): the map
 *  into the element's coordinates, and the mark saying its own are the document's, so a reader neither warns of
 *  the transform nor stretches the paint by the element's. */
export const HELD_ATTR = 'held';

function heldAttrs(held: Matrix | undefined): string {
  if (!held) return '';
  const m = formatMatrix(held);
  return `${m ? ` gradientTransform="${m}"` : ''} ${WEASEL_NS_PREFIX}:${HELD_ATTR}="true"`;
}

export function gradientXml(id: string, paint: Paint, held?: Matrix): string {
  if (!isGradientPaint(paint)) return '';
  const ramp = writtenRamp(paint);
  const [attrs, stops] = [rampAttrs(ramp) + heldAttrs(held), stopsXml(ramp.stops)];
  if (paint.kind === 'linear-gradient') {
    return (
      `<linearGradient id="${id}" gradientUnits="${gradientUnitsAttr(paint.units)}" ` +
      `x1="${trimNumber(paint.from.x)}" y1="${trimNumber(paint.from.y)}" ` +
      `x2="${trimNumber(paint.to.x)}" y2="${trimNumber(paint.to.y)}"` +
      `${attrs}>${stops}</linearGradient>`
    );
  }
  if (paint.kind === 'conic-gradient') {
    const P = WEASEL_NS_PREFIX;
    return (
      `<${P}:conicGradient id="${id}" gradientUnits="${gradientUnitsAttr(paint.units)}" ` +
      `cx="${trimNumber(paint.center.x)}" cy="${trimNumber(paint.center.y)}" ` +
      `angle="${trimNumber(paint.angle)}"` +
      `${attrs}>${stops}</${P}:conicGradient>`
    );
  }
  return (
    `<radialGradient id="${id}" gradientUnits="${gradientUnitsAttr(paint.units)}" ` +
    `cx="${trimNumber(paint.center.x)}" cy="${trimNumber(paint.center.y)}" ` +
    `r="${trimNumber(paint.radius)}"` +
    `${attrs}>${stops}</radialGradient>`
  );
}
