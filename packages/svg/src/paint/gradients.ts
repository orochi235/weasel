/**
 * What SVG gradients and weasel's gradient paints share in both directions —
 * the private namespace, the blend's attributes — and the
 * `<linearGradient>` / `<radialGradient>` / `<wzl:conicGradient>` a gradient
 * paint is written as. Reading them back is `readGradients`.
 */

import { getOwn } from '@weasel-js/registry';
import { nativeSvgSpace } from '@weasel-js/paint-kinds';
import { isGradientPaint, type Paint, type PaintUnits } from '@weasel-js/core';
import { stopsXml } from './gradientStops';
import { straightened } from './straightStops';
import { startThroughout, writtenRamp, type WrittenRamp } from './writtenRamp';
import type { GradientPaint, PatternTransform } from '@weasel-js/paint';
import { multiply } from '@weasel-js/geom';
import { WEASEL_NS_PREFIX } from '../read/svgTag';
import { formatMatrix, trimNumber } from '../geometry/transform';
import type { Matrix } from '../types';

export { WEASEL_NS, WEASEL_NS_PREFIX } from '../read/svgTag';

/**
 * The attributes of a gradient's blend. SVG's own `color-interpolation` carries `sRGB` and `linearRGB` only, so
 * `'srgb-linear'` is written there too, for a renderer that reads it. Every other space SVG cannot state, and the
 * private attributes carry each one: namespaced, so a foreign renderer ignores them, which leaves it blending in
 * sRGB. That is a shifted midpoint rather than a lost paint, so these gradients keep their native element and take
 * no fallback color. `rgb` is named too where stops are marked, which says that the unmarked ones are the kit's.
 */
function rampAttrs({ interpolate, hue, straight }: WrittenRamp): string {
  return (nativeSvgSpace(interpolate) && !straight ? '' : ` ${WEASEL_NS_PREFIX}:interpolate="${interpolate}"`)
    + (interpolate === 'srgb-linear' ? ' color-interpolation="linearRGB"' : '')
    + (hue === 'longer' ? ` ${WEASEL_NS_PREFIX}:hue="longer"` : '');
}

/** `paint`'s ramp as its element states it. Only weasel draws a conic gradient's, so it is the kit's as it stands. */
function rampOf(paint: GradientPaint, onWarn?: (m: string) => void): WrittenRamp {
  const ramp = writtenRamp(paint, onWarn);
  if (paint.kind === 'conic-gradient') return ramp;
  return straightened(paint.kind === 'linear-gradient' && paint.from.x === paint.to.x && paint.from.y === paint.to.y ? startThroughout(ramp) : ramp);
}

/** Whether `paint` is a gradient written with an attribute in weasel's namespace, a stop's `wzl:ease` included, so
 *  the root has to declare it. */
export function usesRampAttrs(paint: Paint): boolean {
  if (!isGradientPaint(paint)) return false;
  const ramp = rampOf(paint);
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
/** On a held gradient with a `transform` of its own, the part of its `gradientTransform` that is that one. */
export const OWN_TRANSFORM_ATTR = 'transform';

/** The `gradientTransform` of a gradient whose own map is `own` and which is held under `held`, and the marks that say so. */
function transformAttrs(own: Matrix | undefined, held: Matrix | undefined): string {
  const whole = held && own ? multiply(held, own) : held ?? own;
  const m = whole && formatMatrix(whole);
  const mine = held && own ? ` ${WEASEL_NS_PREFIX}:${OWN_TRANSFORM_ATTR}="${formatMatrix(own)}"` : '';
  return `${m ? ` gradientTransform="${m}"` : ''}${mine}${held ? ` ${WEASEL_NS_PREFIX}:${HELD_ATTR}="true"` : ''}`;
}

/** Where a radial or conic gradient's element puts its center, and the map that carries it from there. One with a
 *  `transform` is centered on 0, 0 and moved by the map, whose six written places then never scale a far center. */
function placedCenter({ center, transform: t }: { center: { x: number; y: number }; transform?: PatternTransform }): { at: { x: number; y: number }; own?: Matrix } {
  return t === undefined ? { at: center } : { at: { x: 0, y: 0 }, own: [t[0], t[1], t[2], t[3], center.x, center.y] };
}

const OPENING_TAG = /<([\w:.-]+)((?:[^<>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
/** The attribute each paint server takes a transform in. */
const TRANSFORM_OF: Readonly<Record<string, string>> = {
  linearGradient: 'gradientTransform', radialGradient: 'gradientTransform', [`${WEASEL_NS_PREFIX}:conicGradient`]: 'gradientTransform', pattern: 'patternTransform',
};

/** `xml`, a def its paint kind wrote under `id`, held as {@link transformAttrs} holds the kit's own, outside any transform of its own. */
export function heldXml(xml: string, id: string, held: Matrix, onWarn?: (m: string) => void): string {
  let done = false;
  const out = xml.replace(OPENING_TAG, (tag, name: string, attrs: string, close: string) => {
    const transform = getOwn(TRANSFORM_OF, name);
    if (done || !transform || attrOf(attrs, 'id') !== id) return tag;
    done = true;
    const own = attrOf(attrs, transform);
    const rest = own === undefined ? attrs : attrs.replace(attrPattern(transform), '');
    const both = [formatMatrix(held), own].filter(Boolean).join(' ');
    return `<${name}${rest.trimEnd()}${both ? ` ${transform}="${both}"` : ''} ${WEASEL_NS_PREFIX}:${HELD_ATTR}="true"${close}>`;
  });
  if (!done) onWarn?.(`paint "${id}" is written by its kind as an element that takes no transform; it is stretched with the shape it paints`);
  return out;
}

const attrPattern = (name: string): RegExp => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`);

function attrOf(attrs: string, name: string): string | undefined {
  const m = attrPattern(name).exec(attrs);
  return m ? m[1] ?? m[2] : undefined;
}

export function gradientXml(id: string, paint: Paint, held?: Matrix, onWarn?: (m: string) => void): string {
  if (!isGradientPaint(paint)) return '';
  const ramp = rampOf(paint, onWarn);
  const stops = stopsXml(ramp.stops);
  if (paint.kind === 'linear-gradient') {
    return (
      `<linearGradient id="${id}" gradientUnits="${gradientUnitsAttr(paint.units)}" ` +
      `x1="${trimNumber(paint.from.x)}" y1="${trimNumber(paint.from.y)}" ` +
      `x2="${trimNumber(paint.to.x)}" y2="${trimNumber(paint.to.y)}"` +
      `${rampAttrs(ramp)}${transformAttrs(undefined, held)}>${stops}</linearGradient>`
    );
  }
  const { at, own } = placedCenter(paint);
  const attrs = rampAttrs(ramp) + transformAttrs(own, held);
  if (paint.kind === 'conic-gradient') {
    const P = WEASEL_NS_PREFIX;
    return (
      `<${P}:conicGradient id="${id}" gradientUnits="${gradientUnitsAttr(paint.units)}" ` +
      `cx="${trimNumber(at.x)}" cy="${trimNumber(at.y)}" ` +
      `angle="${trimNumber(paint.angle)}"` +
      `${attrs}>${stops}</${P}:conicGradient>`
    );
  }
  return (
    `<radialGradient id="${id}" gradientUnits="${gradientUnitsAttr(paint.units)}" ` +
    `cx="${trimNumber(at.x)}" cy="${trimNumber(at.y)}" ` +
    // The kit draws a negative radius as none, and SVG reads one as the default 50%.
    `r="${trimNumber(Math.max(0, paint.radius))}"` +
    `${attrs}>${stops}</radialGradient>`
  );
}
