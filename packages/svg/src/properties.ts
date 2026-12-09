/**
 * The presentation properties this parser reads through the cascade: whether
 * each inherits, and the one reader that turns its value into what the parser
 * produces. The parser reads every property through {@link readProperty}, and
 * `@supports` answers from the same readers ({@link isDeclarationHonored}), so
 * "is this value honored" and "what is done with it" cannot disagree.
 *
 * A reader returns `undefined` for a value it cannot read, and calls `warn`
 * when it reads one only approximately — a unit it does not convert, a keyword
 * it substitutes. A value is honored when it is read and nothing is warned.
 */

import { hasOwnKey } from '@weasel-js/registry';
import { DEFAULT_FONT_SIZE } from './fontSize';
import {
  readBaselineShift, readDashArray, readFontSize, readLetterSpacing, readMiterLimit, readRatio, readStrokeWidth,
  worldLength, type Warn,
} from './propertyLengths';
import {
  badPaint, isCurrentColor, readClipRef, readColor, readLinecap, readLinejoin, readMarkerRef, readPaint, readSolidColor,
} from './propertyPaint';
import {
  badDecoration, badDisplay, badFontVariant, keyword, readDecoration, readDominantBaseline, readFontStyle, readFontVariant,
  readFontWeight, readTextTransform,
} from './propertyText';

export type { Warn } from './propertyLengths';
export type { PaintValue } from './propertyPaint';
export { numericFontWeight, relativeWeight, type Decoration } from './propertyText';

interface PropertyDef<T> {
  /** Folded into the inherited `StyleContext` rather than read off the element. */
  readonly inherits: boolean;
  /** `value` arrives trimmed and never `inherit`. Keywords compare case-sensitively unless a reader folds case.
   *  `fontSize` is what an `em` or `ex` in it is of. */
  readonly read: (value: string, warn: Warn, prop: string, fontSize: number) => T | undefined;
  /** Whether CSS itself rejects a value, so the cascade drops the declaration as if it were never
   *  written. Absent where `read` covers only part of the property's grammar. */
  readonly invalid?: (value: string) => boolean;
}

/** A read `baseline-shift` as the run keys it sets, a length put in ems of `inheritedSize`. */
export function shiftInEms(
  shift: PropertyValue<'baseline-shift'>, inheritedSize: number,
): { script?: 'super' | 'sub'; baselineShift?: number } {
  const { px, ...rest } = shift;
  return px == null ? rest : { ...rest, baselineShift: px / inheritedSize };
}

/** `'unread'` says the reader is the property's whole grammar: what it cannot read, CSS cannot either.
 *  `'plain'` says so of every value but a function, such as `calc()`, which the reader may not know. */
type Invalid = 'unread' | 'plain' | ((v: string) => boolean);

const unreadBy = <T>(read: PropertyDef<T>['read']) => (v: string): boolean =>
  read(v.toLowerCase(), () => {}, '', DEFAULT_FONT_SIZE) === undefined;
const plainUnread = <T>(read: PropertyDef<T>['read']) => (v: string): boolean => !v.includes('(') && unreadBy(read)(v);

const invalidOf = <T>(read: PropertyDef<T>['read'], invalid?: Invalid): { invalid?: (v: string) => boolean } => {
  if (invalid === 'unread') return { invalid: unreadBy(read) };
  if (invalid === 'plain') return { invalid: plainUnread(read) };
  return invalid ? { invalid } : {};
};

/** The `<geometry-box>` keywords `clip-path` takes, which name no clip this parser reads. */
const GEOMETRY_BOXES: ReadonlySet<string> = new Set([
  'border-box', 'padding-box', 'content-box', 'margin-box', 'fill-box', 'stroke-box', 'view-box',
]);
const inherited = <T>(read: PropertyDef<T>['read'], invalid?: Invalid): PropertyDef<T> & { inherits: true } =>
  ({ inherits: true, read, ...invalidOf(read, invalid) });
const own = <T>(read: PropertyDef<T>['read'], invalid?: Invalid): PropertyDef<T> & { inherits: false } =>
  ({ inherits: false, read, ...invalidOf(read, invalid) });

/** A color the reader cannot read is invalid unless it is a function, some of which it does not know. */
const unreadColor = (read: (v: string) => unknown) => (v: string): boolean =>
  !v.includes('(') && read(v) === undefined;

export const PROPERTIES = {
  'fill': inherited(readPaint, badPaint),
  'fill-opacity': inherited(readRatio, 'plain'),
  'fill-rule': inherited(keyword('nonzero', 'evenodd'), 'unread'),
  'stroke': inherited(readPaint, badPaint),
  'stroke-width': inherited(readStrokeWidth, 'plain'),
  'stroke-opacity': inherited(readRatio, 'plain'),
  'stroke-linecap': inherited(readLinecap, 'unread'),
  'stroke-linejoin': inherited(readLinejoin, 'unread'),
  'stroke-dasharray': inherited(readDashArray, 'plain'),
  'stroke-dashoffset': inherited(worldLength, 'plain'),
  'stroke-miterlimit': inherited(readMiterLimit, 'plain'),
  'marker-start': inherited(readMarkerRef, 'plain'),
  'marker-mid': inherited(readMarkerRef, 'plain'),
  'marker-end': inherited(readMarkerRef, 'plain'),
  'color': inherited(readColor, unreadColor(readColor)),
  'font-size': inherited(readFontSize, 'plain'),
  'font-family': inherited((v) => (v.length > 0 ? v : undefined)),
  'font-weight': inherited(readFontWeight, 'plain'),
  'font-style': inherited(readFontStyle, 'plain'),
  'text-anchor': inherited(keyword('start', 'middle', 'end'), 'unread'),
  'dominant-baseline': inherited(readDominantBaseline, 'unread'),
  'letter-spacing': inherited(readLetterSpacing, 'plain'),
  'text-decoration': inherited(readDecoration, badDecoration),
  'direction': inherited(keyword('ltr', 'rtl'), 'unread'),
  'text-transform': inherited(readTextTransform, 'unread'),
  'font-variant': inherited(readFontVariant, badFontVariant),
  'opacity': own(readRatio, 'plain'),
  'stop-color': own(readSolidColor, unreadColor((v) => readSolidColor(v, () => {}, ''))),
  'stop-opacity': own(readRatio, 'plain'),
  'baseline-shift': own(readBaselineShift, (v) => !/^(?:top|center|bottom)$/i.test(v) && plainUnread(readBaselineShift)(v)),
  'vector-effect': own(keyword('none', 'non-scaling-stroke'), 'unread'),
  'clip-path': own(readClipRef, (v) => !v.includes('(') && !GEOMETRY_BOXES.has(v.toLowerCase()) && readClipRef(v) === undefined),
  'clip-rule': inherited(keyword('nonzero', 'evenodd'), 'unread'),
  'display': own(keyword('none', 'inline'), badDisplay),
  'visibility': inherited(keyword('visible', 'hidden', 'collapse'), 'unread'),
} as const satisfies Record<string, PropertyDef<unknown>>;

export type PropertyName = keyof typeof PROPERTIES;
export type InheritedPropertyName = {
  [K in PropertyName]: (typeof PROPERTIES)[K]['inherits'] extends true ? K : never
}[PropertyName];
export type PropertyValue<K extends PropertyName> =
  (typeof PROPERTIES)[K] extends PropertyDef<infer T> ? T : never;

export const INHERITED_PROPERTIES = (Object.keys(PROPERTIES) as PropertyName[])
  .filter((p): p is InheritedPropertyName => PROPERTIES[p].inherits);

const silent: Warn = () => {};

/** Read a raw cascaded value of `prop`; `undefined` when absent or unreadable.
 *  `fontSize` is the size an `em` or `ex` in it is of. */
export function readProperty<K extends PropertyName>(
  prop: K, raw: string | null | undefined, warn: Warn = silent, fontSize = DEFAULT_FONT_SIZE,
): PropertyValue<K> | undefined {
  if (raw == null) return undefined;
  const v = raw.trim();
  if (CSS_WIDE_KEYWORDS.has(v.toLowerCase())) return undefined;
  return PROPERTIES[prop].read(v, warn, prop, fontSize) as PropertyValue<K> | undefined;
}

/** The keywords every property takes. */
export const CSS_WIDE_KEYWORDS: ReadonlySet<string> = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer']);

/**
 * Whether CSS drops a declaration of `prop: value` at parse time, so that a
 * lower-ranked one (or inheritance) stands. False for a value this parser only
 * fails to understand, and for any property it does not read.
 */
export function isDeclarationInvalid(prop: string, value: string): boolean {
  if (!hasOwnKey(PROPERTIES, prop)) return false;
  const v = value.trim();
  if (CSS_WIDE_KEYWORDS.has(v.toLowerCase())) return false;
  const invalid = (PROPERTIES[prop] as PropertyDef<unknown>).invalid;
  return invalid ? invalid(v) : false;
}

/** An element's own presentation attribute for `prop`, as written; null when absent or CSS would drop it. */
export function presentationAttribute(el: Element, prop: PropertyName): string | null {
  const raw = el.getAttribute(prop);
  return raw == null || isDeclarationInvalid(prop, raw) ? null : raw;
}

/** The properties that do not inherit whose reader follows an explicit `inherit` to the parent (`isNonScalingStroke`,
 *  `clipFor`). */
const FOLLOWS_INHERIT: ReadonlySet<string> = new Set(['vector-effect', 'clip-path']);

/** The properties whose one reader is handed `currentColor` already resolved against `color` (`readStops`). */
const RESOLVES_CURRENT_COLOR: ReadonlySet<string> = new Set(['stop-color']);

/**
 * Whether a declaration of `prop: value` would change what this parser
 * produces, exactly as asked. `initial` and `unset` are honored for every
 * property, as the inheritance fold and each reader's initial value take them;
 * `inherit` for inherited properties and those {@link FOLLOWS_INHERIT} names.
 */
export function isDeclarationHonored(prop: string, value: string): boolean {
  const name = prop.toLowerCase();
  if (!hasOwnKey(PROPERTIES, name)) return false;
  const v = value.trim();
  const word = v.toLowerCase();
  if (word === 'inherit') return PROPERTIES[name].inherits || FOLLOWS_INHERIT.has(name);
  if (word === 'initial' || word === 'unset') return true;
  if (isCurrentColor(word) && RESOLVES_CURRENT_COLOR.has(name)) return true;
  let warned = false;
  return readProperty(name, v, () => { warned = true; }) !== undefined && !warned;
}