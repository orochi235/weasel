/** The value an animated property shows where no animation sets it, as an animation reads it. */
import { getOwn } from '@weasel-js/registry';
import { declaredOf, keepsParent, resolveCurrentColor } from './cascade';
import { PROPERTIES, type InheritedPropertyName } from './properties';
import { styleAt } from './styleAt';
import { instanceParentOf } from './useInstances';

const INITIAL: Readonly<Record<string, string>> = {
  'opacity': '1', 'fill-opacity': '1', 'stroke-opacity': '1', 'stop-opacity': '1', 'flood-opacity': '1',
  'fill': 'black', 'stroke': 'none', 'color': 'black', 'stop-color': 'black', 'flood-color': 'black', 'lighting-color': 'white',
  'stroke-width': '1', 'stroke-dashoffset': '0', 'stroke-miterlimit': '4', 'stroke-dasharray': 'none', 'font-size': '16',
  'x': '0', 'y': '0', 'cx': '0', 'cy': '0', 'r': '0', 'x1': '0', 'y1': '0', 'x2': '0', 'y2': '0', 'visibility': 'visible',
  'display': 'inline',
};
/** The properties whose value may be `currentColor`, which an animation reads as the color it computes to. */
const COLORS = new Set(['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color']);

/**
 * `prop`'s computed value on `el`: its own cascaded value, else its parent's for a property that inherits or one the
 * element sets to `inherit`, else the property's initial value, with a font-relative length computed and `currentColor`
 * resolved. A property the cascade does not know is read from its attribute. Null where it has none the import knows.
 */
export function underlyingValueOf(el: Element, prop: string): string | null {
  const known = getOwn(PROPERTIES, prop);
  const raw = known?.inherits ? inheritedValueOf(el, prop as InheritedPropertyName) : ownValueOf(el, prop, known !== undefined);
  return raw !== null && COLORS.has(prop) ? resolveCurrentColor(raw, styleAt(el)) : raw;
}

/** An inherited property, as the cascade computes it at `el`. */
function inheritedValueOf(el: Element, prop: InheritedPropertyName): string | null {
  return styleAt(el)[prop] ?? getOwn(INITIAL, prop) ?? null;
}

/** A property that does not inherit unless set to `inherit`; `cascaded` where the cascade, not the attribute, has its value. */
function ownValueOf(el: Element, prop: string, cascaded: boolean): string | null {
  for (let at: Element | null = el; at;) {
    const own = declaredOf(at, prop) ?? (cascaded ? null : at.getAttribute(prop));
    const word = own?.trim().toLowerCase();
    if (own !== null && !keepsParent(own)) return word === 'initial' ? (getOwn(INITIAL, prop) ?? null) : own;
    if (word !== 'inherit') break;
    at = instanceParentOf(at);
  }
  return getOwn(INITIAL, prop) ?? null;
}
