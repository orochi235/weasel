/** Geometry and transforms a document states in CSS, which rank over the attributes of the same names. */
import { getOwn } from '@weasel-js/registry';
import { declaredOf } from '../cascade/cascade';
import { aboutOrigin } from './cssTransformTrack';
import { transformOriginOf } from './cssTransformBox';
import { transformListOf } from './cssTransformList';
import { CSS_WIDE_KEYWORDS } from '../properties/properties';
import { isTransformAnimated } from '../smil/smilShapes';
import { tagOf } from '../read/svgTag';
import { parseTransform } from '../geometry/transform';
import { IDENTITY_MATRIX, type Matrix } from '../types';

const BOX = ['x', 'y', 'width', 'height'] as const;
/** The geometry each element takes from CSS (SVG 2, "Geometry properties"). */
export const CSS_GEOMETRY: Readonly<Record<string, readonly string[]>> = {
  rect: [...BOX, 'rx', 'ry'], svg: BOX, image: BOX, use: BOX, circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], path: ['d'],
};

/** A number with no unit, which CSS takes as a length only where it is 0. */
const UNITLESS = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

/** The path data a CSS `d` value holds: what is inside its `path()`, empty for `none`; null for any other shape. */
export function pathDataOfCss(css: string): string | null {
  const text = css.trim();
  return /^none$/i.test(text) ? '' : /^path\(\s*(?:(?:nonzero|evenodd)\s*,\s*)?(["'])(.*)\1\s*\)$/is.exec(text)?.[2] ?? null;
}

/** `el`'s geometry attribute `name`, or what CSS sets it to where it can. The root's own size is its page's, so CSS leaves it. */
export function geometryAttribute(el: Element, name: string): string | null {
  const css = declaredOf(el, name)?.trim();
  if (css === undefined || css === null || el.parentElement === null || !getOwn(CSS_GEOMETRY, tagOf(el))?.includes(name)) return el.getAttribute(name);
  if (CSS_WIDE_KEYWORDS.has(css.toLowerCase())) return null;
  if (name === 'd') return pathDataOfCss(css) ?? el.getAttribute(name);
  return UNITLESS.test(css) && Number(css) !== 0 ? el.getAttribute(name) : css;
}

/**
 * `el`'s own transform: what CSS sets over its attribute, about its `transform-origin`. One an animation moves is its
 * attribute's alone, since the animation's samples carry the rest.
 */
export function transformOf(el: Element, onWarn?: (m: string) => void): Matrix {
  const css = declaredOf(el, 'transform');
  const attribute = el.getAttribute('transform');
  if ((css === null && (attribute === null || declaredOf(el, 'transform-origin') === null)) || isTransformAnimated(el)) return parseTransform(attribute, onWarn);
  if (css !== null && CSS_WIDE_KEYWORDS.has(css.trim().toLowerCase())) return IDENTITY_MATRIX;
  const placed = transformOriginOf(el);
  if ('error' in placed) onWarn?.(`a CSS transform has ${placed.error}; it turns about 0 0`);
  const origin = 'error' in placed ? [0, 0] as const : placed.origin;
  const fns = css === null ? [['m', ...parseTransform(attribute, onWarn)] as const] : transformListOf(css, 'error' in placed ? null : placed.box);
  if (fns === null) {
    onWarn?.(`the CSS transform "${css}" is not one this reader reads; what it moves is drawn unmoved`);
    return IDENTITY_MATRIX;
  }
  return fns.length === 0 ? IDENTITY_MATRIX : aboutOrigin(fns, origin);
}
