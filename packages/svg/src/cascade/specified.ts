/** What an element's declaration of a property that does not inherit comes to, its CSS-wide keyword followed. */
import { fontRelativeComputed, fontSizeOf } from '../properties/fontSize';
import { CSS_WIDE_KEYWORDS } from '../properties/properties';
import { declaredOf } from './cascade';
import { inheritedFrom, styleAt } from './styleAt';
import { instanceParentOf } from './useInstances';

/** A value and the element that gives it: `'initial'` for that or `unset`, and null where nothing sets it. */
export interface Specified { readonly at: Element; readonly value: string | null }

/** What `el` says of a property as `said` reads it off an element, or for `inherit` what its parent does. */
export function followed(el: Element, said: (at: Element) => string | null): Specified {
  for (let at: Element | null = el; at; at = instanceParentOf(at)) {
    const value = said(at);
    const word = value?.trim().toLowerCase() ?? '';
    if (word === 'inherit') continue;
    if (!CSS_WIDE_KEYWORDS.has(word)) return { at, value };
    // The cascade has rolled back a `revert` that a declaration gives.
    return { at, value: word === 'initial' || word === 'unset' ? 'initial' : null };
  }
  return { at: el, value: 'initial' };
}

/** {@link followed}, another element's value as {@link inheritedFrom} computes it; null for none and for the initial one. */
export function followedValue(el: Element, said: (at: Element) => string | null): string | null {
  const { at, value } = followed(el, said);
  if (value === null || value === 'initial') return null;
  return at === el ? value : inheritedFrom(at, value);
}

/** {@link followed} for `el` from `start`, itself or its parent, a font-relative length another element gives computed there. */
export function specifiedFrom(el: Element, said: (at: Element) => string | null, start = el): Specified {
  const { at, value } = followed(start, said);
  return { at, value: value === null || at === el ? value : fontRelativeComputed(value, fontSizeOf(styleAt(at)), 'px') };
}

/** `el`'s value of the CSS property `prop`, which does not inherit; null where it has the initial one. */
export function specifiedOf(el: Element, prop: string): string | null {
  const { value } = specifiedFrom(el, (at) => declaredOf(at, prop));
  return value === 'initial' ? null : value;
}
