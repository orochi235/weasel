/** Geometry and transforms a document states in CSS, which rank over the attributes of the same names. */
import { getOwn } from '@weasel-js/registry';
import { declaredOf } from '../cascade/cascade';
import { inheritedFrom } from '../cascade/styleAt';
import { instanceParentOf } from '../cascade/useInstances';
import { aboutOrigin } from './cssTransformTrack';
import { transformOriginOf } from './cssTransformBox';
import { transformListOf } from './cssTransformList';
import { CSS_GEOMETRY, pathDataOfCss } from '../properties/geometryProperties';
import { CSS_WIDE_KEYWORDS } from '../properties/properties';
import { isTransformAnimated } from '../smil/smilShapes';
import { tagOf } from '../read/svgTag';
import { parseTransform } from '../geometry/transform';
import { IDENTITY_MATRIX, type Matrix } from '../types';

const isWide = (value: string): boolean => CSS_WIDE_KEYWORDS.has(value.trim().toLowerCase());
const isInherit = (value: string | undefined | null): boolean => value?.trim().toLowerCase() === 'inherit';
const takesFromCss = (el: Element, name: string): boolean => getOwn(CSS_GEOMETRY, tagOf(el))?.includes(name) === true;

/** What `el` says of the geometry property `name`, a CSS-wide keyword as it is written; null for nothing. */
function saidGeometry(el: Element, name: string): string | null {
  const css = declaredOf(el, name)?.trim();
  const attribute = takesFromCss(el, name) ? el.getAttribute(name) : null;
  if (css === undefined) return attribute;
  return name === 'd' && !isWide(css) ? pathDataOfCss(css) ?? attribute : css;
}

/** `el`'s geometry attribute `name`, or what CSS sets it to where it can, its parent's for `inherit`. The root's own size
 *  is its page's, so CSS leaves it. */
export function geometryAttribute(el: Element, name: string): string | null {
  if (el.parentElement === null || !takesFromCss(el, name)) return el.getAttribute(name);
  let from: Element | null = el;
  let said = saidGeometry(el, name);
  while (isInherit(said)) {
    from = instanceParentOf(from!);
    said = from && saidGeometry(from, name);
  }
  if (said === null || isWide(said)) return null;
  return from === el ? said : inheritedFrom(from!, said);
}

/** The transform stated of `el`, in CSS or else in its attribute, its parent's for `inherit`; null for none. */
export function statedTransform(el: Element): { readonly css: string } | { readonly attribute: string } | null {
  for (let at: Element | null = el; at; at = instanceParentOf(at)) {
    const css = declaredOf(at, 'transform');
    if (isInherit(css)) continue;
    if (css !== null) return isWide(css) ? null : { css };
    const attribute = at.getAttribute('transform');
    return attribute === null ? null : { attribute };
  }
  return null;
}

/**
 * `el`'s own transform: what CSS sets over its attribute, about its `transform-origin`. One an animation moves is its
 * attribute's alone, since the animation's samples carry the rest.
 */
export function transformOf(el: Element, onWarn?: (m: string) => void): Matrix {
  if (isTransformAnimated(el)) return parseTransform(el.getAttribute('transform'), onWarn);
  const stated = statedTransform(el);
  if (stated === null) return IDENTITY_MATRIX;
  if ('attribute' in stated && declaredOf(el, 'transform-origin') === null) return parseTransform(stated.attribute, onWarn);
  const placed = transformOriginOf(el);
  if ('error' in placed) onWarn?.(`a CSS transform has ${placed.error}; it turns about 0 0`);
  const origin = 'error' in placed ? [0, 0] as const : placed.origin;
  const fns = 'attribute' in stated ? [['m', ...parseTransform(stated.attribute, onWarn)] as const] : transformListOf(stated.css, 'error' in placed ? null : placed.box);
  if (fns === null) {
    onWarn?.(`the CSS transform "${'css' in stated ? stated.css : ''}" is not one this reader reads; what it moves is drawn unmoved`);
    return IDENTITY_MATRIX;
  }
  return fns.length === 0 ? IDENTITY_MATRIX : aboutOrigin(fns, origin);
}
