/** Geometry and transforms a document states in CSS, which rank over the attributes of the same names. */
import { getOwn } from '@weasel-js/registry';
import { declaredOf } from '../cascade/cascade';
import { specifiedFrom } from '../cascade/specified';
import { aboutOrigin } from './cssTransformTrack';
import { pathDataOfCss } from './cssPathValue';
import { lengthReaderOf, transformOriginOf } from './cssTransformBox';
import { attributeTransformList, transformListOf, type TransformBox, type TransformFn } from './cssTransformList';
import { CSS_WIDE_KEYWORDS } from '../properties/properties';
import { isTransformSmilAlone } from '../smil/smilShapes';
import { tagOf } from '../read/svgTag';
import { parseTransform } from '../geometry/transform';
import { isOutermostSvg } from '../properties/lengths';
import { IDENTITY_MATRIX, type Matrix } from '../types';

const BOX = ['x', 'y', 'width', 'height'] as const;
/** The geometry each element takes from CSS (SVG 2, "Geometry properties"). */
export const CSS_GEOMETRY: Readonly<Record<string, readonly string[]>> = {
  rect: [...BOX, 'rx', 'ry'], svg: BOX, image: BOX, use: BOX, circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], path: ['d'],
};

/** Whether `name` is geometry `el` takes from CSS. */
export const isCssGeometry = (el: Element, name: string): boolean => getOwn(CSS_GEOMETRY, tagOf(el))?.includes(name) === true;

/** `el`'s geometry attribute `name`, or what CSS sets it to where it can. The root's own size is its page's, so CSS leaves it. */
export function geometryAttribute(el: Element, name: string): string | null {
  return el.parentElement === null || !isCssGeometry(el, name) ? el.getAttribute(name) : geometryFrom(el, name, el);
}

/** Geometry `name` as `start`, `el` or its parent, has it, for `el`: a percentage stays one. Null for its initial value. */
export function geometryFrom(el: Element, name: string, start: Element): string | null {
  const { value } = specifiedFrom(el, (at) => geometrySaid(at, name), start);
  return value === 'initial' ? null : value;
}

/** What `el` says of geometry `name`: its CSS, where CSS takes it, else its attribute where its tag has one. */
function geometrySaid(el: Element, name: string): string | null {
  const css = declaredOf(el, name)?.trim();
  const attribute = isCssGeometry(el, name) ? el.getAttribute(name) : null;
  if (css === undefined) return attribute;
  if (CSS_WIDE_KEYWORDS.has(css.toLowerCase())) return css;
  return name === 'd' ? pathDataOfCss(css) ?? attribute : css;
}

/** A `transform` as written, and whether in the attribute's syntax rather than CSS's. */
export interface GivenTransform { readonly raw: string; readonly attribute: boolean }

/** The transform `start`, `el` or its parent, has, for `el`; null for none. */
export function givenTransform(el: Element, start = el): GivenTransform | null {
  const { at, value } = specifiedFrom(el, (e) => declaredOf(e, 'transform') ?? e.getAttribute('transform'), start);
  return value === null || value === 'initial' ? null : { raw: value, attribute: declaredOf(at, 'transform') === null };
}

/** The CSS `transform` `raw` on `el` as primitives, a percentage of `box`; null where it is not one the import reads. */
export const cssTransformOf = (el: Element, raw: string, box: TransformBox | null): TransformFn[] | null => transformListOf(raw, box, lengthReaderOf(el));

/** `given`, a transform `el` has, as primitives; null where it is not one the import reads. */
export const givenListOf = (el: Element, given: GivenTransform, box: TransformBox | null): TransformFn[] | null =>
  (given.attribute ? attributeTransformList(given.raw) : cssTransformOf(el, given.raw, box));

/**
 * `el`'s own transform: what CSS sets over its attribute, about its `transform-origin`. One SMIL alone moves is its
 * attribute's, which is what SMIL animates.
 */
export function transformOf(el: Element, onWarn?: (m: string) => void): Matrix {
  const attribute = el.getAttribute('transform');
  // The outermost `<svg>` turns about its center where nothing says otherwise, its attribute too.
  const plain = attribute === null || (declaredOf(el, 'transform-origin') === null && !isOutermostSvg(el));
  if (isTransformSmilAlone(el) || (declaredOf(el, 'transform') === null && plain)) return parseTransform(attribute, onWarn);
  const given = givenTransform(el);
  if (given === null) return IDENTITY_MATRIX;
  const { origin, box, error } = transformOriginOf(el);
  if (error) onWarn?.(`a CSS transform has ${error}; it turns about 0 0`);
  const fns = given.attribute ? [['m', ...parseTransform(given.raw, onWarn)] as const] : cssTransformOf(el, given.raw, box);
  if (fns === null) {
    onWarn?.(`the CSS transform "${given.raw}" is not one this reader reads; what it moves is drawn unmoved`);
    return IDENTITY_MATRIX;
  }
  return fns.length === 0 ? IDENTITY_MATRIX : aboutOrigin(fns, origin);
}
