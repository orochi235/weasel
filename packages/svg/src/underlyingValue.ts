/** The value an animated property shows where no animation sets it, as an animation reads it. */
import { getOwn } from '@weasel-js/registry';
import { declaredOf, keepsParent } from './cascade';

const INHERITS = new Set([
  'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-dashoffset',
  'stroke-miterlimit', 'color', 'font-size', 'visibility',
]);
const INITIAL: Readonly<Record<string, string>> = {
  'opacity': '1', 'fill-opacity': '1', 'stroke-opacity': '1', 'stop-opacity': '1', 'flood-opacity': '1',
  'fill': 'black', 'stroke': 'none', 'color': 'black', 'stop-color': 'black', 'flood-color': 'black', 'lighting-color': 'white',
  'stroke-width': '1', 'stroke-dashoffset': '0', 'stroke-miterlimit': '4', 'stroke-dasharray': 'none', 'font-size': '16',
  'x': '0', 'y': '0', 'cx': '0', 'cy': '0', 'r': '0', 'x1': '0', 'y1': '0', 'x2': '0', 'y2': '0', 'visibility': 'visible',
  'display': 'inline',
};

/**
 * `prop`'s computed value on `el` as written: its own cascaded value or attribute, else its parent's for a
 * property that inherits or one the element sets to `inherit`, else the property's initial value. Null where it has
 * none the import knows.
 */
export function underlyingValueOf(el: Element, prop: string): string | null {
  for (let at: Element | null = el; at;) {
    const own = declaredOf(at, prop) ?? at.getAttribute(prop);
    const word = own?.trim().toLowerCase();
    if (own !== null && !keepsParent(own)) return word === 'initial' ? (getOwn(INITIAL, prop) ?? null) : own;
    if (word !== 'inherit' && !INHERITS.has(prop)) break;
    at = at.parentElement;
  }
  return getOwn(INITIAL, prop) ?? null;
}
