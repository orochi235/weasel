/**
 * SVG style cascade: presentation attributes, `<style>` rules, `style=""`, inheritance.
 *
 * Most SVG paint/text properties inherit down the element tree. Rather than
 * re-walking the DOM parent chain per attribute at leaf-emit time, the parser
 * threads a resolved `StyleContext` down through the recursion (alongside the
 * transform matrix): at each element we fold the element's own cascaded values onto
 * the inherited cascade once, and leaves read resolved values directly.
 */

import { appendAll, createPart } from '@weasel-js/registry';
import { parseDeclarations, type Declaration } from '../stylesheets/cssScan';
import { containerQueryHolds, queryContainerOf } from '../stylesheets/container';
import { compareSpecificity, specificity, type Specificity } from '../stylesheets/specificity';
import {
  DEFAULT_MEDIA_ENVIRONMENT, evaluateMediaQuery, mediaEnvironmentFor, type SvgMediaEnvironment,
} from '../stylesheets/media';
import {
  ATTRIBUTE_PROPERTIES, CARRIED_PROPERTIES, CSS_WIDE_KEYWORDS, numericFontWeight, readProperty,
  type InheritedPropertyName, type PropertyValue, type ReadPropertyName, type Warn,
} from '../properties/properties';
import {
  CascadeLayers, parseStylesheet, type StyleRule, type StylesheetContext,
} from '../stylesheets/stylesheet';
import { computeFontRelative, fontSizeOf } from '../properties/fontSize';
import { READ_PAST_CASCADE } from '../properties/geometryProperties';
import { parseUrlRef } from '../properties/color';
import { isQuietAttribute } from './attributes';
import { longhandsOf } from './shorthands';
import { tagOf } from '../read/svgTag';

export { parseDeclarations, specificity, type Declaration, type Specificity };
export { CascadeLayers, parseStylesheet, type StyleRule, type StylesheetContext };

/**
 * Raw resolved value of each inheritable presentation property in effect at a
 * point in the tree. An absent key means the property is unset all the way up,
 * and the consumer applies its own default (matching the pre-cascade
 * `readInheritedAttr` → null contract). Values are raw SVG strings; callers
 * parse them (color, number, keyword, …).
 */
export type StyleContext = Readonly<Partial<Record<InheritedPropertyName, string>>>;

/** The empty cascade — seeds the root. */
export const EMPTY_STYLE: StyleContext = {};

const XHTML_NS = 'http://www.w3.org/1999/xhtml';
/** Whether a `<style>` is SVG's, or XHTML's, which browsers apply inside an SVG too. */
const isStyle = (style: Element): boolean => tagOf(style) === 'style' || style.namespaceURI === XHTML_NS;

function appliesAsCss(style: Element, ctx: StylesheetContext): boolean {
  const type = style.getAttribute('type')?.trim().toLowerCase();
  if (type && type !== 'text/css') return false;
  return evaluateMediaQuery(style.getAttribute('media') ?? '', ctx.media ?? DEFAULT_MEDIA_ENVIRONMENT);
}

/** A rule with its layer's rank for normal declarations; `!important` reverses it. */
interface RankedRule extends StyleRule {
  readonly rank: number;
}

/** A document's rules, sorted ascending by (layer rank, specificity, source order): the cascade's order for normal
 *  declarations. `media` is what they were evaluated against, and sizes the root as a query container. */
interface BoundSheet {
  readonly rules: readonly RankedRule[];
  /** Each `@keyframes` body by name: of several, the one in the highest layer, unlayered above all, then the last. */
  readonly keyframes: ReadonlyMap<string, string>;
  readonly media: SvgMediaEnvironment;
  /** The root's computed font size, settled once for the document: what an `em` side of its viewport is of. */
  readonly rootFontSize: number;
  readonly onWarn?: (message: string) => void;
  /** What an element sets under these rules, found once for each. */
  readonly cascadeOf: (el: Element) => Cascade;
}

function boundSheet(parts: Omit<BoundSheet, 'cascadeOf'>): BoundSheet {
  const sheet: BoundSheet = { ...parts, cascadeOf: createPart((el: Element) => cascadeWith(el, sheet)) };
  return sheet;
}

const sheetCache = new WeakMap<Document, BoundSheet>();

/**
 * Evaluate `doc`'s stylesheets now against the environment its root implies, `overrides` winning over it, reporting
 * to `onWarn`. A document never bound is read on first use the same way, with nothing reported.
 */
export function bindStylesheets(
  doc: Document, overrides: Partial<SvgMediaEnvironment> = {}, onWarn?: (message: string) => void,
): void {
  sheetCache.set(doc, settledSheet(doc, overrides, onWarn));
}

function documentSheet(doc: Document): BoundSheet {
  const cached = sheetCache.get(doc);
  if (cached) return cached;
  const sheet = settledSheet(doc, {});
  sheetCache.set(doc, sheet);
  return sheet;
}

/**
 * `doc`'s rules, against the viewport its percentages read too. That viewport can hang on the root's font size,
 * which the rules can set, so the size is settled once: the rules collected quietly against the environment the
 * root's own size gives, the root's cascaded size read under them, and the rules collected again against the
 * environment that size gives. A size that itself hangs on a media query is taken from the first pass, not iterated.
 */
function settledSheet(doc: Document, overrides: Partial<SvgMediaEnvironment>, onWarn?: (message: string) => void): BoundSheet {
  const root = doc.documentElement;
  if (!root) {
    const media = { ...DEFAULT_MEDIA_ENVIRONMENT, ...overrides };
    return boundSheet({ ...collectRules(doc, media, onWarn), media, rootFontSize: fontSizeOf(EMPTY_STYLE), onWarn });
  }
  const first = mediaEnvironmentFor(root, overrides);
  const firstPass = boundSheet({ ...collectRules(doc, first), media: first, rootFontSize: fontSizeOf(EMPTY_STYLE) });
  const size = firstPass.cascadeOf(root).values.get('font-size');
  const rootFontSize = fontSizeOf(size === undefined ? EMPTY_STYLE : { 'font-size': size });
  const settled = mediaEnvironmentFor(root, overrides, rootFontSize);
  const media = settled.width === first.width && settled.height === first.height ? first : settled;
  return boundSheet({ ...collectRules(doc, media, onWarn), media, rootFontSize, onWarn });
}

/** The environment `doc`'s media queries answer to, which its viewport units are of too. */
export const mediaOf = (doc: Document): SvgMediaEnvironment => documentSheet(doc).media;

/** `doc`'s root's computed font size, as its stylesheets settle it: what an `em` side of the root is of. */
export const rootFontSizeOf = (doc: Document): number => documentSheet(doc).rootFontSize;

/**
 * Whether every `@container` query around a rule holds for `el`. Only the
 * root `<svg>` has a box a static parse knows the size of, so it is the one
 * query container, and the root itself has none above it to be queried.
 */
function containersHold(el: Element, containers: readonly string[], sheet: BoundSheet): boolean {
  const root = el.ownerDocument?.documentElement;
  if (!root || el === root) return false;
  const declared = sheet.cascadeOf(root).values;
  const container = queryContainerOf((prop) => declared.get(prop), sheet.media);
  return containers.every((prelude) => containerQueryHolds(prelude, container));
}

function collectRules(
  doc: Document, media: SvgMediaEnvironment, onWarn?: (message: string) => void,
): Pick<BoundSheet, 'rules' | 'keyframes'> {
  const definitions: { name: string; body: string; layer: string }[] = [];
  const ctx: StylesheetContext = {
    media, onWarn, selector: (s) => isValidSelector(doc, s), onKeyframes: (name, body, layer) => definitions.push({ name, body, layer }),
  };
  const layers = new CascadeLayers();
  const rules: StyleRule[] = [];
  for (const style of Array.from(doc.getElementsByTagNameNS('*', 'style'))) {
    if (!isStyle(style) || !appliesAsCss(style, ctx)) continue;
    appendAll(rules, parseStylesheet(style.textContent ?? '', rules.length, ctx, layers));
  }
  const ranks = layers.ranks();
  const rankOf = (r: { layer: string }): number => ranks.get(r.layer) ?? 0;
  return {
    // The sort is stable, so within a rank the last in source order is set last and stands.
    keyframes: new Map(definitions.sort((x, y) => rankOf(x) - rankOf(y)).map((d) => [d.name, d.body])),
    rules: rules.map((r) => ({ ...r, rank: rankOf(r) })).sort((x, y) => x.rank - y.rank || compareCascade(x, y)),
  };
}

function compareCascade(x: StyleRule, y: StyleRule): number {
  return compareSpecificity(x.specificity, y.specificity) || x.order - y.order;
}

function isValidSelector(doc: Document, selector: string): boolean {
  const root = doc.documentElement;
  if (!root || !selector.trim()) return false;
  try {
    root.matches(selector);
    return true;
  } catch {
    return false;
  }
}

function matches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector);
  } catch {
    return false;
  }
}

/** Elements whose `fill` attribute is SMIL's `freeze` / `remove`, not the paint. */
const ANIMATION_TAGS = new Set(['animate', 'set', 'animatetransform', 'animatecolor', 'animatemotion']);

/**
 * The cascaded value of every property `el` sets. Lowest to highest:
 * presentation attributes, normal rules, normal inline, `!important` rules,
 * `!important` inline (CSS Cascade 5, SVG2). Layers order the rules within
 * each importance, reversed for `!important`. A value CSS rejects is dropped,
 * as CSS drops it, so the one below it stands. `revert` rolls back every author
 * declaration, presentation attributes among them, and `revert-layer` those of its own layer, leaving the property unset
 * where nothing is left.
 */
const cascaded = (el: Element): ReadonlyMap<string, string> => cascadeOf(el).values;

/** What `el` sets: each property's cascaded value, and the attributes that are none and not plainly nothing to report. */
interface Cascade { readonly values: ReadonlyMap<string, string>; readonly others: readonly string[] | undefined }

const cascadeOf = (el: Element): Cascade => documentSheet(el.ownerDocument).cascadeOf(el);

/** What `el` sets by itself, in its `style` attribute over its presentation attributes, no stylesheet asked. */
export const statedOf = createPart((el: Element): ReadonlyMap<string, string> => cascadeWith(el, null).values);

/** What `el` sets under `sheet`'s rules. */
function cascadeWith(el: Element, sheet: BoundSheet | null): Cascade {
  const matched = (sheet ? sheet.rules : []).filter((r) => matches(el, r.selector)
    && (!r.containers || containersHold(el, r.containers, sheet!)));
  const inline = parseDeclarations(el.getAttribute('style') ?? '');
  const out = new Map<string, string>();
  // What the layers below the one being applied gave, which `revert-layer` rolls back to.
  let below: ReadonlyMap<string, string> = out;
  const enterLayer = (): void => {
    below = new Map(out);
  };
  const take = (prop: string, value: string, written: string): void => {
    const longhands = longhandsOf(prop, value);
    if (longhands === null) {
      sheet?.onWarn?.(`${written} is not a valid ${prop}; it is ignored, as CSS ignores it`);
      return;
    }
    for (const [longhand, part] of longhands) takeLonghand(longhand, part);
  };
  const takeLonghand = (prop: string, value: string): void => {
    const word = value.trim().toLowerCase();
    // Every declaration here is the author's, and no user-agent rule sets an SVG property. An attribute read outside the
    // cascade is the author's too, so a `revert` of it leaves the word that overrides it.
    const rolledBack = word === 'revert' ? (READ_PAST_CASCADE.has(prop) ? 'unset' : undefined) : word === 'revert-layer' ? below.get(prop) : value;
    if (rolledBack === undefined) out.delete(prop);
    else out.set(prop, rolledBack);
  };
  enterLayer();
  const timed = ANIMATION_TAGS.has(tagOf(el));
  let others: string[] | undefined;
  for (const name of el.getAttributeNames()) {
    if (ATTRIBUTE_PROPERTIES.has(name)) {
      if (timed && name === 'fill') continue;
      const attr = el.getAttribute(name)!;
      take(name, attr, `${name}="${attr}"`);
    } else if (!isQuietAttribute(name)) (others ??= []).push(name);
  }
  const importantOrder = [...matched].sort((x, y) => y.rank - x.rank || compareCascade(x, y));
  for (const [important, ordered] of [[false, matched], [true, importantOrder]] as const) {
    const declare = (d: Declaration): void => {
      if (d.important === important) take(d.prop, d.value, `${d.prop}: ${d.value}`);
    };
    let rank: number | null = null;
    for (const r of ordered) {
      if (r.rank !== rank) {
        rank = r.rank;
        enterLayer();
      }
      r.declarations.forEach(declare);
    }
    enterLayer();
    inline.forEach(declare);
  }
  for (const prop of UNREAD_PAINT_UNSETS) {
    const value = out.get(prop);
    if (value == null || CSS_WIDE_KEYWORDS.has(value.trim().toLowerCase()) || readProperty(prop, value) !== undefined) continue;
    out.set(prop, 'unset');
    sheet?.onWarn?.(`${prop}: ${value} is not a color this reader can read; it is read as unset`);
  }
  return { values: out, others };
}

/** Everything `el` sets in CSS or as a presentation attribute, each at its cascaded value. */
export const declarationsOf = cascaded;
/** `el`'s attributes that set no property and that `attributes.ts` does not pass over; undefined for none. */
export const unreadAttributesOf = (el: Element): readonly string[] | undefined => cascadeOf(el).others;

/** Inherited paints kept by the cascade as a function it might not know, read as `unset` when unreadable. */
const UNREAD_PAINT_UNSETS = ['fill', 'stroke', 'color'] as const;

/**
 * Resolve an element's own (cascaded, pre-inheritance) value for a property that inherits; `ownOf` reads one that does not:
 * stylesheet rules and `style=""` by CSS precedence, then the presentation
 * attribute, which ranks below any author rule (SVG2).
 */
export function ownProp(el: Element, prop: InheritedPropertyName): string | null {
  return cascaded(el).get(prop) ?? null;
}

/** `el`'s cascaded value of any declared property, a presentation property or not (`animation-name`); null where none. */
export function declaredOf(el: Element, prop: string): string | null {
  return cascaded(el).get(prop) ?? null;
}

/** The body of the `@keyframes` named `name` in `doc`'s stylesheets, as written; undefined for none. */
export function keyframesOf(doc: Document, name: string): string | undefined {
  return documentSheet(doc).keyframes.get(name);
}

/** Whether a cascaded value of an inherited property hands on the parent's: `inherit`, or `unset`. */
export function keepsParent(value: string): boolean {
  const word = value.trim().toLowerCase();
  return word === 'inherit' || word === 'unset';
}

/** {@link keepsParent} for `prop`: `color: currentColor` is `inherit` by another name (CSS Color 4). */
const takesParent = (prop: InheritedPropertyName, value: string): boolean =>
  keepsParent(value) || (prop === 'color' && value.trim().toLowerCase() === 'currentcolor');

/** Whether `el` gives an inherited property a value of its own rather than taking its parent's. */
export function setsOwn(el: Element, prop: InheritedPropertyName): boolean {
  const own = ownProp(el, prop);
  return own != null && !takesParent(prop, own);
}

/**
 * Fold an element's own cascaded values ({@link ownProp}) onto the inherited cascade.
 * A property that is absent or literally `inherit` keeps the parent value;
 * any other own value overrides, and an `em` or `ex` in it is computed to user
 * units here, where its font size is known. Returns the parent unchanged (same object)
 * when the element sets no inheritable property, avoiding a needless clone.
 */
export function deriveStyle(parent: StyleContext, el: Element): StyleContext {
  let next: Partial<Record<InheritedPropertyName, string>> | null = null;
  for (const [name, own] of cascaded(el)) {
    if (!CARRIED_PROPERTIES.has(name)) continue;
    const prop = name as InheritedPropertyName;
    if (takesParent(prop, own)) continue;
    if (!next) next = { ...parent };
    if (own.trim().toLowerCase() === 'initial') delete next[prop];
    else next[prop] = own;
  }
  if (next) {
    computeFontRelative(next, fontSizeOf(parent));
    const fw = readProperty('font-weight', next['font-weight']);
    // A child inherits the weight `bolder` or `lighter` computes to, not the keyword.
    if (fw === 'bolder' || fw === 'lighter') {
      next['font-weight'] = String(numericFontWeight(fw, numericFontWeight(readProperty('font-weight', parent['font-weight'])) ?? 400));
    }
  }
  return next ?? parent;
}

/** Whether a paint value is `currentColor`, alone or as a paint server's fallback: one each element resolves against its own `color`. */
export function namesCurrentColor(raw: string | null | undefined): boolean {
  if (raw == null) return false;
  const s = raw.trim();
  const url = parseUrlRef(s);
  return (url ? url.rest : s).toLowerCase() === 'currentcolor';
}

/**
 * Resolve a paint value that may be the `currentColor` keyword against the
 * cascade's `color`. Non-currentColor values pass through; null passes through.
 * `color`'s SVG initial value is black.
 */
export function resolveCurrentColor(raw: string | null, style: StyleContext): string | null {
  if (raw == null) return null;
  const s = raw.trim();
  const url = parseUrlRef(s);
  const keyword = url ? url.rest : s;
  if (!namesCurrentColor(raw)) return raw;
  const color = readProperty('color', style['color']);
  const resolved = color == null || color.toLowerCase() === 'currentcolor' ? '#000000' : color;
  return url ? `${s.slice(0, s.length - keyword.length)}${resolved}` : resolved;
}

/** An element's own value of `prop`, which inherits, read by the property's one reader; undefined where it takes its parent's. */
export function ownValue<K extends InheritedPropertyName & ReadPropertyName>(
  el: Element, prop: K, warn?: Warn, fontSize?: number,
): PropertyValue<K> | undefined {
  return readProperty(prop, ownProp(el, prop), warn, fontSize);
}

/** Whether `style`'s `visibility` leaves what it applies to undrawn. */
export function visibilityHides(style: StyleContext): boolean {
  const v = styleValue(style, 'visibility');
  return v === 'hidden' || v === 'collapse';
}

/** The inherited value of `prop` in effect at `style`, read by the property's one reader. */
export function styleValue<K extends InheritedPropertyName & ReadPropertyName>(
  style: StyleContext, prop: K, warn?: Warn,
): PropertyValue<K> | undefined {
  return readProperty(prop, style[prop], warn);
}
