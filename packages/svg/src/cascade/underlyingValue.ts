/** The value an animated property shows where no animation sets it, as an animation reads it. */
import { getOwn } from '@weasel-js/registry';
import { declaredOf, resolveCurrentColor } from './cascade';
import { geometryAttribute, geometryFrom, isCssGeometry } from '../cssAnimation/cssGeometry';
import { lengthAxisOf, shapeGeometry } from '../read/lowerLeaf';
import { PROPERTIES, type InheritedPropertyName } from '../properties/properties';
import { autoRadii, parsePoints } from '../read/shapes';
import { followed } from './specified';
import { styleAt } from './styleAt';
import { tagOf } from '../read/svgTag';
import { instanceParentOf } from './useInstances';

const INITIAL: Readonly<Record<string, string>> = {
  'opacity': '1', 'fill-opacity': '1', 'stroke-opacity': '1', 'stop-opacity': '1', 'flood-opacity': '1',
  'fill': 'black', 'stroke': 'none', 'color': 'black', 'stop-color': 'black', 'flood-color': 'black', 'lighting-color': 'white',
  'stroke-width': '1', 'stroke-dashoffset': '0', 'stroke-miterlimit': '4', 'stroke-dasharray': 'none', 'font-size': '16',
  'font-style': 'normal', 'font-variant': 'normal', 'font-weight': 'normal', 'font-stretch': 'normal', 'line-height': 'normal',
  'x': '0', 'y': '0', 'cx': '0', 'cy': '0', 'r': '0', 'x1': '0', 'y1': '0', 'x2': '0', 'y2': '0', 'visibility': 'visible',
  'display': 'inline',
  // Path data, as the attribute holds it, rather than CSS's `none`.
  'd': '',
  'width': 'auto', 'height': 'auto', 'rx': 'auto', 'ry': 'auto',
};
/** The properties whose value may be `currentColor`, which an animation reads as the color it computes to. */
const COLORS = new Set(['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color']);

/**
 * `prop`'s computed value on `el`: its own cascaded value, else its parent's for a property that inherits or one the
 * element sets to `inherit`, else the property's initial value, with a font-relative length computed and `currentColor`
 * resolved. A shape's length is the one it is drawn with, in user units, its `points` the ones drawn, and any other property the cascade does not know
 * is read from its attribute. Null where it has none the import knows.
 */
export function underlyingValueOf(el: Element, prop: string): string | null {
  if (prop === 'points') return parsePoints(el.getAttribute(prop) ?? '').map(({ x, y }) => `${x},${y}`).join(' ');
  const known = getOwn(PROPERTIES, prop);
  const raw = known?.inherits ? inheritedValueOf(el, prop as InheritedPropertyName) : ownValueOf(el, prop, known !== undefined);
  return raw !== null && COLORS.has(prop) ? resolveCurrentColor(raw, styleAt(el)) : raw;
}

/** An inherited property, as the cascade computes it at `el`. */
function inheritedValueOf(el: Element, prop: InheritedPropertyName): string | null {
  return styleAt(el)[prop] ?? getOwn(INITIAL, prop) ?? null;
}

/** The length shape `el` is drawn with for `prop`, in user units. */
function drawnLength(el: Element, prop: string): string {
  const g = shapeGeometry(el, tagOf(el), () => {});
  const [rx, ry] = autoRadii(Number(g.rx), Number(g.ry));
  return String(prop === 'rx' ? rx : prop === 'ry' ? ry : getOwn(g, prop));
}

/** A property that does not inherit unless set to `inherit`; `cascaded` where the cascade, not the attribute, has its value. */
function ownValueOf(el: Element, prop: string, cascaded: boolean): string | null {
  if (lengthAxisOf(tagOf(el), prop) !== undefined) return drawnLength(el, prop);
  const value = isCssGeometry(el, prop) ? geometryAttribute(el, prop)
    : followed(el, (at) => declaredOf(at, prop) ?? (cascaded ? null : at.getAttribute(prop))).value;
  return value === null || value === 'initial' ? getOwn(INITIAL, prop) ?? null : value;
}

/** What the CSS-wide keyword `word` in a keyframe comes to for `prop` on `el`, written as {@link underlyingValueOf}'s is:
 *  for `revert-layer`, what the element shows unanimated. */
export function keywordValueOf(el: Element, prop: string, word: string): string | null {
  const key = word.trim().toLowerCase();
  if (key === 'revert-layer') return underlyingValueOf(el, prop);
  const inherits = key === 'inherit' || (key !== 'initial' && getOwn(PROPERTIES, prop)?.inherits === true);
  const parent = inherits ? instanceParentOf(el) : null;
  const value = parent === null ? null : isCssGeometry(el, prop) ? geometryFrom(el, prop, parent) : underlyingValueOf(parent, prop);
  return value ?? getOwn(INITIAL, prop) ?? null;
}
