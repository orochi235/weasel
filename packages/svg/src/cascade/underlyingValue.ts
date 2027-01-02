import { strokeScale } from '../properties/lengths';
/** The value an animated property shows where no animation sets it, as an animation reads it. */
import { getOwn } from '@weasel-js/registry';
import { declaredOf, resolveCurrentColor } from './cascade';
import { geometryAttribute, geometryFrom, isCssGeometry } from '../cssAnimation/cssGeometry';
import { lengthAxisOf, shapeGeometry } from '../read/lowerLeaf';
import { fixedPx, fontSizeOf } from '../properties/fontSize';
import { readFirstLength, readLength } from '../properties/lengths';
import { dimension, readRatio } from '../properties/propertyLengths';
import { PROPERTIES, readProperty, type InheritedPropertyName } from '../properties/properties';
import { DECORATION_RESETS } from '../properties/textDecoration';
import { smilKind } from '../smil/smilValues';
import { autoRadii, parsePoints } from '../read/shapes';
import { followedValue } from './specified';
import { styleAt } from './styleAt';
import { tagOf } from '../read/svgTag';
import { instanceParentOf } from './useInstances';

const INITIAL: Readonly<Record<string, string>> = {
  'opacity': '1', 'fill-opacity': '1', 'stroke-opacity': '1', 'stop-opacity': '1', 'flood-opacity': '1',
  'fill': 'black', 'stroke': 'none', 'color': 'black', 'stop-color': 'black', 'flood-color': 'black', 'lighting-color': 'white',
  'stroke-width': '1', 'stroke-dashoffset': '0', 'stroke-miterlimit': '4', 'stroke-dasharray': 'none', 'font-size': '16',
  'font-style': 'normal', 'font-variant': 'normal', 'font-weight': 'normal', 'font-stretch': 'normal', 'line-height': 'normal',
  'text-decoration-line': 'none', ...DECORATION_RESETS,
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
 * element sets to `inherit`, else the property's initial value, with a number, a length, or an opacity as the plain
 * number the drawing takes it as, and `currentColor` resolved. A shape's length is the one it is drawn with, in user units, its `points` the ones drawn, and any other property the cascade does not know
 * is read from its attribute. Null where it has none the import knows.
 */
export function underlyingValueOf(el: Element, prop: string): string | null {
  if (prop === 'points') return parsePoints(el.getAttribute(prop) ?? '').map(({ x, y }) => `${x},${y}`).join(' ');
  if (prop === 'text-decoration') return underlyingValueOf(el, 'text-decoration-line');
  if (prop === 'font-size') return String(fontSizeOf(styleAt(el)));
  const known = getOwn(PROPERTIES, prop);
  const raw = known?.inherits ? inheritedValueOf(el, prop as InheritedPropertyName) : ownValueOf(el, prop, known !== undefined);
  if (raw === null) return null;
  return COLORS.has(prop) ? resolveCurrentColor(raw, styleAt(el)) : drawnNumber(el, prop, raw);
}

const NUMBERS_READ: ReadonlySet<string> = new Set(['stroke-width', 'stroke-dashoffset', 'stroke-miterlimit', 'letter-spacing'] satisfies NumberRead[]);
type NumberRead = 'stroke-width' | 'stroke-dashoffset' | 'stroke-miterlimit' | 'letter-spacing';
const isNumberRead = (prop: string): prop is NumberRead => NUMBERS_READ.has(prop);

/** `raw` as the number the static reader of `prop` takes it as, or `prop`'s initial value where that reader cannot read
 *  it; `raw` itself for a property that is no number, and for `letter-spacing: normal`. */
function drawnNumber(el: Element, prop: string, raw: string): string | null {
  const kind = smilKind(prop);
  if (isNumberRead(prop) || kind === 'opacity') {
    const n = isNumberRead(prop) ? readProperty(prop, raw, undefined, undefined, (unit) => strokeScale(el, unit)) : readRatio(raw.trim());
    return n === null ? raw : n === undefined ? getOwn(INITIAL, prop) ?? null : String(n);
  }
  // An attribute no cascade reader takes, such as a gradient's `x1`; `pathLength` is a number and never a length.
  const d = kind === 'number' && prop !== 'pathLength' ? dimension(raw.trim()) : undefined;
  const px = d && fixedPx(d.unit);
  return px === undefined ? raw : String(d!.n * px);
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

/** Where `el`, no shape, is put or how large it is, in user units, as the drawing reads it; undefined where `prop` says
 *  neither. The root's own size is its page's, a percentage of nothing here. */
function placedLength(el: Element, prop: string): number | undefined {
  const tag = tagOf(el);
  if ((tag === 'text' || tag === 'tspan') && (prop === 'x' || prop === 'y')) return readFirstLength(el, prop, NaN, () => {});
  if (prop === 'd' || el.parentElement === null || !isCssGeometry(el, prop)) return undefined;
  return readLength(el, prop, prop === 'x' || prop === 'width' ? 'x' : 'y', NaN, () => {});
}

/** A property that does not inherit unless set to `inherit`; `cascaded` where the cascade, not the attribute, has its value. */
function ownValueOf(el: Element, prop: string, cascaded: boolean): string | null {
  const initial = getOwn(INITIAL, prop) ?? null;
  if (lengthAxisOf(tagOf(el), prop) !== undefined) return drawnLength(el, prop);
  const placed = placedLength(el, prop);
  if (placed !== undefined) return Number.isFinite(placed) ? String(placed) : initial;
  const value = isCssGeometry(el, prop) ? geometryAttribute(el, prop)
    : followedValue(el, (at) => declaredOf(at, prop) ?? (cascaded ? null : at.getAttribute(prop)));
  return value ?? initial;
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
