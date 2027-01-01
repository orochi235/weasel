import { hasSubstitution } from '../stylesheets/cssTokens';
import { acceptsColor } from './color';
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

import { getOwn, hasOwnKey } from '@weasel-js/registry';
import { CSS_WIDE_KEYWORDS } from './cssWide';
import { DEFAULT_FONT_SIZE } from './fontSize';
import {
  readBaselineShift, readDashArray, readFontSize, readLetterSpacing, readMiterLimit, readRatio, readStrokeWidth,
  worldLength, type UnitScale, type Warn,
} from './propertyLengths';
import {
  badMarkerRef, badPaint, isCurrentColor, readClipRef, readColor, readLinecap, readLinejoin, readMarkerRef, readPaint, readSolidColor,
} from './propertyPaint';
import {
  badDisplay, badFontVariant, keyword, readDominantBaseline, readFontStyle, readFontVariant,
  readFontWeight, readOverflow, readTabSize, readTextTransform, readWhiteSpace,
} from './propertyText';
import { badDecorationLine, readDecorationLine } from './textDecoration';
import { isViewportUnit } from '../stylesheets/viewportUnits';
import { isPlacementRead } from '../cssAnimation/cssPlacementSyntax';
import { UNREAD_CSS, UNREAD_INHERITED, UNREAD_OWN, type InheritedRule, type UnreadInherited, type UnreadOwn } from './unreadProperties';

export type { Warn } from './propertyLengths';
export type { PaintValue } from './propertyPaint';
export { numericFontWeight, relativeWeight } from './propertyText';
export type { Decoration } from './textDecoration';

interface PropertyDef<T> {
  /** Folded into the inherited `StyleContext` rather than read off the element. */
  readonly inherits: boolean;
  /** `value` arrives trimmed and never `inherit`. Keywords compare case-sensitively unless a reader folds case.
   *  `fontSize` is what an `em` or `ex` in it is of. */
  readonly read: (value: string, warn: Warn, prop: string, fontSize: number, scaleOf?: UnitScale) => T | undefined;
  /** Whether CSS itself rejects a value, so the cascade drops the declaration as if it were never
   *  written. Absent where `read` covers only part of the property's grammar. */
  readonly invalid?: (value: string) => boolean;
}

/** A read `baseline-shift` as the run keys it sets, a length put in ems of `inheritedSize`. */
export function shiftInEms(
  shift: PropertyValue<'baseline-shift'>, runSize: number, inheritedSize = runSize, lineHeight = inheritedSize,
): { script?: 'super' | 'sub'; baselineShift?: number } {
  const { px, fraction, baselineShift, ...rest } = shift;
  const distance = px ?? (fraction === undefined ? undefined : fraction * lineHeight);
  if (distance !== undefined) return { ...rest, baselineShift: distance / runSize };
  return baselineShift === undefined ? rest : { ...rest, baselineShift: baselineShift * inheritedSize / runSize };
}

/** `'unread'` says the reader is the property's whole grammar: what it cannot read, CSS cannot either.
 *  `'plain'` says so of every value but a function, such as `calc()`, which the reader may not know. */
type Invalid = 'unread' | 'plain' | ((v: string) => boolean);

const unreadBy = <T>(read: PropertyDef<T>['read']) => (v: string): boolean =>
  read(v.toLowerCase(), () => {}, '', DEFAULT_FONT_SIZE) === undefined;
const isMathValue = (v: string): boolean =>
  /^(?:oblique\s+)?(?:calc|min|max|clamp|round|mod|rem|sin|cos|tan|asin|acos|atan|atan2|pow|sqrt|hypot|log|exp|abs|sign)\(/i.test(v);

const plainUnread = <T>(read: PropertyDef<T>['read']) => (v: string): boolean => !isMathValue(v) && !hasSubstitution(v) && unreadBy(read)(v);

const syntaxUnread = <T>(read: PropertyDef<T>['read']) => (v: string): boolean =>
  !hasSubstitution(v) && unreadBy(read)(v);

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

/** The properties this parser reads. */
export const READ_PROPERTIES = {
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
  'marker-start': inherited(readMarkerRef, badMarkerRef),
  'marker-mid': inherited(readMarkerRef, badMarkerRef),
  'marker-end': inherited(readMarkerRef, badMarkerRef),
  'color': inherited(readColor, (v) => !acceptsColor(v)),
  'font-size': inherited(readFontSize, 'plain'),
  'font-family': inherited((v) => (v.length > 0 ? v : undefined)),
  'font-weight': inherited(readFontWeight, 'plain'),
  'font-style': inherited(readFontStyle, syntaxUnread(readFontStyle)),
  'text-anchor': inherited(keyword('start', 'middle', 'end'), 'unread'),
  'dominant-baseline': inherited(readDominantBaseline, 'unread'),
  'letter-spacing': inherited(readLetterSpacing, 'plain'),
  'text-decoration-line': inherited(readDecorationLine, badDecorationLine),
  'direction': inherited(keyword('ltr', 'rtl'), 'unread'),
  'text-transform': inherited(readTextTransform, 'unread'),
  'font-variant': inherited(readFontVariant, badFontVariant),
  'opacity': own(readRatio, 'plain'),
  'stop-color': own(readSolidColor, (v) => !acceptsColor(v)),
  'stop-opacity': own(readRatio, 'plain'),
  'baseline-shift': own(readBaselineShift, (v) => !/^(?:top|center|bottom)$/i.test(v) && plainUnread(readBaselineShift)(v)),
  'vector-effect': own(keyword('none', 'non-scaling-stroke'), 'unread'),
  'clip-path': own(readClipRef, (v) => !v.includes('(') && !GEOMETRY_BOXES.has(v.toLowerCase()) && readClipRef(v) === undefined),
  'overflow': own(readOverflow, 'unread'),
  'clip-rule': inherited(keyword('nonzero', 'evenodd'), 'unread'),
  'display': own(keyword('none', 'inline'), badDisplay),
  'visibility': inherited(keyword('visible', 'hidden', 'collapse'), 'unread'),
  'white-space': inherited(readWhiteSpace, 'unread'),
  'tab-size': inherited(readTabSize, syntaxUnread(readTabSize)),
} as const satisfies Record<string, PropertyDef<unknown>>;

const named = <K extends string, I extends boolean>(names: readonly K[], inherits: I) =>
  Object.fromEntries(names.map((name) => [name, { inherits }])) as Readonly<Record<K, { readonly inherits: I }>>;

/** Every property this parser knows. One with no `read` is reported where it is lost: `UNREAD_INHERITED` says where
 *  for one that inherits, and `OWN` for one that does not. */
export const PROPERTIES = {
  ...READ_PROPERTIES,
  ...named(Object.keys(UNREAD_INHERITED) as UnreadInherited[], true),
  ...named<UnreadOwn, false>([...UNREAD_OWN, ...UNREAD_CSS], false),
};

export type PropertyName = keyof typeof PROPERTIES;
/** A property this parser reads. */
export type ReadPropertyName = keyof typeof READ_PROPERTIES;
export type InheritedPropertyName = {
  [K in PropertyName]: (typeof PROPERTIES)[K]['inherits'] extends true ? K : never
}[PropertyName];
export type PropertyValue<K extends ReadPropertyName> =
  (typeof READ_PROPERTIES)[K] extends PropertyDef<infer T> ? T : never;

/** The inherited properties something is done with where they land, read or reported. */
export const CARRIED_PROPERTIES: ReadonlySet<string> = new Set(Object.keys(PROPERTIES)
  .filter((p) => p === 'line-height' || (PROPERTIES[p as PropertyName].inherits && getOwn(UNREAD_INHERITED as Readonly<Record<string, InheritedRule>>, p)?.inert === undefined)));

/** The properties CSS alone sets: an attribute of the name is none. */
const CSS_ALONE: ReadonlySet<string> = new Set<PropertyName>([...UNREAD_CSS, 'text-decoration-line']);
/** The properties an attribute of the same name sets, `transform-origin` and `transform-box` among them (SVG 2), and the
 *  one shorthand that has an attribute. */
export const ATTRIBUTE_PROPERTIES: ReadonlySet<string> = new Set(
  [...Object.keys(PROPERTIES).filter((p) => !CSS_ALONE.has(p)), 'text-decoration', 'transform-origin', 'transform-box'],
);

const silent: Warn = () => {};

/** Read a raw cascaded value of `prop`; `undefined` when absent or unreadable.
 *  `fontSize` is the size an `em` or `ex` in it is of. */
export function readProperty<K extends ReadPropertyName>(
  prop: K, raw: string | null | undefined, warn: Warn = silent, fontSize = DEFAULT_FONT_SIZE, scaleOf?: UnitScale,
): PropertyValue<K> | undefined {
  if (raw == null) return undefined;
  const v = raw.trim();
  if (CSS_WIDE_KEYWORDS.has(v.toLowerCase())) return undefined;
  return READ_PROPERTIES[prop].read(v, warn, prop, fontSize, scaleOf) as PropertyValue<K> | undefined;
}

export { CSS_WIDE_KEYWORDS };

/**
 * Whether CSS drops a declaration of `prop: value` at parse time, so that a
 * lower-ranked one (or inheritance) stands. False for a value this parser only
 * fails to understand, and for any property it does not read.
 */
export function isDeclarationInvalid(prop: string, value: string): boolean {
  if (!hasOwnKey(READ_PROPERTIES, prop)) return false;
  const v = value.trim();
  if (CSS_WIDE_KEYWORDS.has(v.toLowerCase())) return false;
  const invalid = (READ_PROPERTIES[prop] as PropertyDef<unknown>).invalid;
  return invalid ? invalid(v) : false;
}

const STROKE_LENGTHS: ReadonlySet<string> = new Set(['stroke-width', 'stroke-dasharray', 'stroke-dashoffset']);
const strokeFeatureScale: UnitScale = (unit) => unit === '%' || isViewportUnit(unit) ? 1 : undefined;
const fontFeatureScale: UnitScale = (unit) => isViewportUnit(unit) ? 1 : undefined;

/** The properties whose one reader is handed `currentColor` already resolved against `color` (`readStops`). */
const RESOLVES_CURRENT_COLOR: ReadonlySet<string> = new Set(['stop-color']);

/**
 * Whether a declaration of `prop: value` would change what this parser
 * produces, exactly as asked. Every CSS-wide keyword is honored for every
 * property: `initial` and `unset` as the inheritance fold and each reader's
 * initial value take them, `inherit` as that fold and `ownOf` follow it to the
 * parent, and `revert` and `revert-layer` as the cascade rolls them back.
 */
export function isDeclarationHonored(prop: string, value: string): boolean {
  const name = prop.toLowerCase();
  const v = value.trim();
  if (!hasOwnKey(READ_PROPERTIES, name)) return isPlacementRead(name, v);
  const word = v.toLowerCase();
  if (CSS_WIDE_KEYWORDS.has(word)) return true;
  if (isCurrentColor(word) && RESOLVES_CURRENT_COLOR.has(name)) return true;
  let warned = false;
  const scale = STROKE_LENGTHS.has(name) ? strokeFeatureScale : name === 'font-size' ? fontFeatureScale : undefined;
  return readProperty(name, v, () => { warned = true; }, DEFAULT_FONT_SIZE, scale) !== undefined && !warned;
}