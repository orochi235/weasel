/**
 * What each kind of element does with each property that does not inherit. A property is read through {@link ownOf}, which
 * takes only the pairs {@link OWN} declares `'read'`; `dropped.ts` reports the rest, and `own.test.ts` holds the table to
 * what the parser does.
 */
import type { KeyRule, ReadKey } from '@weasel-js/registry';
import { declaredOf } from './cascade';
import {
  CSS_WIDE_KEYWORDS, readProperty, type InheritedPropertyName, type PropertyName, type PropertyValue, type ReadPropertyName, type Warn,
} from '../properties/properties';
import { readRatio } from '../properties/propertyLengths';
import { inheritedFrom } from './styleAt';
import { instanceParentOf } from './useInstances';
import type { UnreadOwn } from '../properties/unreadProperties';

/** A property that does not inherit. */
export type OwnProperty = Exclude<PropertyName, InheritedPropertyName>;
type ReadOwn = Exclude<ReadPropertyName, InheritedPropertyName>;
type Rules<P extends string> = Readonly<Record<P, KeyRule>>;

/** What every kind of element says of alike: the properties none reads, and `overflow`, which a marker alone reads. */
type Shared = UnreadOwn | 'overflow';

const NOT_HERE = { inert: 'applies to other elements' } as const;
const IN_DEFS = { inert: 'says how a filter, mask or paint server is made, not how this is drawn' } as const;
const FLOWED = { inert: 'flows text into a shape where a viewer can; each line is placed by its own x and y as well' } as const;

/** Nothing of these on an element that draws only through something else: a run, a stop, a clip's outline. */
const NOTHING = {
  'filter': NOT_HERE, 'mask': NOT_HERE, 'mask-image': NOT_HERE, 'mix-blend-mode': NOT_HERE, 'backdrop-filter': NOT_HERE,
  'rotate': NOT_HERE, 'scale': NOT_HERE, 'translate': NOT_HERE, 'offset-path': NOT_HERE, 'overflow': NOT_HERE,
  'background': NOT_HERE, 'background-color': NOT_HERE, 'background-image': NOT_HERE,
  'alignment-baseline': NOT_HERE, 'unicode-bidi': NOT_HERE,
  'text-decoration-style': NOT_HERE, 'text-decoration-color': NOT_HERE, 'text-decoration-thickness': NOT_HERE,
  'flood-color': IN_DEFS, 'flood-opacity': IN_DEFS, 'lighting-color': IN_DEFS, 'mask-type': IN_DEFS, 'solid-color': IN_DEFS, 'solid-opacity': IN_DEFS,
  'enable-background': { inert: 'made a backdrop for filters, and no viewer reads it' },
  'isolation': { inert: 'bounds what mix-blend-mode, reported, blends with' },
  'clip': { inert: 'clips only a positioned box of a page' },
  'text-overflow': FLOWED, 'shape-inside': FLOWED, 'shape-subtract': FLOWED, 'shape-padding': FLOWED, 'shape-margin': FLOWED,
  'shape-image-threshold': FLOWED, 'inline-size': FLOWED,
  'will-change': { inert: 'a hint to a renderer about speed' }, 'user-select': { inert: 'what a pointer selects' }, 'touch-action': { inert: 'what a touch does' },
} as const satisfies Rules<Shared>;

const turned = (name: string) => ({ lost: `the CSS property ${name} is not read; what it moves is drawn unmoved` }) as const;
const TRANSFORMS = {
  'rotate': turned('rotate'), 'scale': turned('scale'), 'translate': turned('translate'), 'offset-path': turned('offset-path'),
} as const;

/** What is lost of any element that draws as a whole. */
const DRAWN = {
  ...NOTHING,
  'filter': { lost: 'filter is not read; what it changes is drawn unfiltered' },
  'mask': { lost: 'mask is not read; what it hides is drawn whole' },
  'mask-image': { lost: 'mask-image is not read; what it hides is drawn whole' },
  'mix-blend-mode': { lost: 'mix-blend-mode is not read; everything is painted over what is under it' },
  'backdrop-filter': { lost: 'backdrop-filter is not read; what is behind is drawn unfiltered' },
  ...TRANSFORMS,
} as const satisfies Rules<Shared>;

const BACKGROUND = { lost: 'the background of the root <svg> is not read; the drawing has none', unless: (v) => /^transparent$/i.test(v.trim()) } as const satisfies KeyRule;

/** Whether the element that sets a decoration's `value` rules no line of its own, or the value is how every line is drawn. */
const ruled = (value: string, get: (key: string) => string | undefined): boolean => /^(?:none|blink|initial|unset|)$/i.test(get('text-decoration-line')?.trim() ?? '') || /^(?:solid|currentcolor|from-font)$/i.test(value.trim());
export const DECORATION = { lost: 'a text-decoration\'s style, color and thickness are not read; each line is drawn solid, in the text\'s fill', unless: ruled } as const satisfies KeyRule;
/** What is lost of text, in a run as in the whole. */
const LETTERS = {
  'alignment-baseline': { lost: 'alignment-baseline is not read; text sits on its line\'s baseline', unless: (v) => /^(?:baseline|alphabetic)$/i.test(v.trim()) },
  'unicode-bidi': { lost: 'unicode-bidi is not read; letters take the order their script gives them', unless: (v) => /^(?:embed|isolate|plaintext)$/i.test(v.trim()) },
  'text-decoration-style': DECORATION, 'text-decoration-color': DECORATION, 'text-decoration-thickness': DECORATION,
} as const satisfies Partial<Rules<UnreadOwn>>;

const NO_STOP = { 'stop-color': NOT_HERE, 'stop-opacity': NOT_HERE } as const;
const NO_STROKE = { 'vector-effect': { inert: 'does not inherit, and this strokes nothing itself' } } as const;
const NO_LETTERS = { 'baseline-shift': { inert: 'does not inherit, and this sets no text itself' } } as const;

/** What each element kind does with each property that does not inherit. */
export const OWN = {
  root: { ...DRAWN, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'background': BACKGROUND, 'background-color': BACKGROUND, 'background-image': BACKGROUND, 'opacity': 'read', 'clip-path': 'read', 'display': 'read' },
  svg: {
    ...DRAWN, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'opacity': 'read', 'clip-path': 'read', 'display': 'read',
    'overflow': { lost: 'overflow on a nested <svg> is not read; what it holds is drawn past its edges', unless: (v) => /^visible$/i.test(v.trim()) },
  },
  group: { ...DRAWN, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'opacity': 'read', 'clip-path': 'read', 'display': 'read' },
  use: { ...DRAWN, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'opacity': 'read', 'clip-path': 'read', 'display': 'read' },
  symbol: { ...DRAWN, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'opacity': 'read', 'clip-path': 'read', 'display': 'read' },
  shape: { ...DRAWN, ...NO_STOP, ...NO_LETTERS, 'opacity': 'read', 'clip-path': 'read', 'display': 'read', 'vector-effect': 'read' },
  image: { ...DRAWN, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'opacity': 'read', 'clip-path': 'read', 'display': 'read' },
  text: { ...DRAWN, ...LETTERS, ...NO_STOP, 'opacity': 'read', 'clip-path': 'read', 'display': 'read', 'vector-effect': 'read', 'baseline-shift': 'read' },
  tspan: {
    ...NOTHING, ...LETTERS, ...NO_STOP, 'opacity': 'read', 'clip-path': { inert: 'clips a whole <text>, never a run of it' },
    'display': 'read', 'vector-effect': 'read', 'baseline-shift': 'read',
  },
  markerPart: {
    ...DRAWN, ...NO_STOP, ...NO_LETTERS, 'opacity': 'read', 'display': 'read',
    'clip-path': { lost: 'clip-path inside a <marker> is not read; the marker is drawn unclipped' },
    'vector-effect': { lost: 'vector-effect inside a <marker> is not read; the marker\'s outline scales with it' },
  },
  marker: {
    ...NOTHING, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'display': NOT_HERE, 'overflow': 'read',
    'filter': DRAWN.filter, 'mask': DRAWN.mask, 'mask-image': DRAWN['mask-image'],
    'opacity': { lost: 'opacity on a <marker> is not read; the marker is drawn at its shapes\' own', unless: (v) => readRatio(v.trim()) === 1 },
    'clip-path': { lost: 'clip-path on a <marker> is not read; the marker is clipped to its viewport alone' },
  },
  patternImage: {
    ...DRAWN, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'opacity': 'read', 'display': 'read',
    'clip-path': { lost: 'clip-path inside a <pattern> is not read; its picture is drawn whole' },
  },
  clipPath: { ...NOTHING, ...TRANSFORMS, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'opacity': NOT_HERE, 'display': NOT_HERE, 'clip-path': 'read' },
  clipShape: { ...NOTHING, ...TRANSFORMS, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'opacity': { inert: 'a clip takes a shape\'s outline alone' }, 'clip-path': 'read', 'display': 'read' },
  gradient: { ...NOTHING, ...NO_STOP, ...NO_STROKE, ...NO_LETTERS, 'opacity': NOT_HERE, 'clip-path': NOT_HERE, 'display': NOT_HERE },
  stop: { ...NOTHING, ...NO_STROKE, ...NO_LETTERS, 'opacity': NOT_HERE, 'clip-path': NOT_HERE, 'display': NOT_HERE, 'stop-color': 'read', 'stop-opacity': 'read' },
} as const satisfies Readonly<Record<string, Rules<OwnProperty>>>;

/** The kinds of element a property that does not inherit is read off. */
export type ElementKind = keyof typeof OWN;
/** The properties `OWN` says an element of kind `E` reads; of a union of kinds, those each of them reads. */
export type OwnRead<E extends ElementKind> = ReadKey<(typeof OWN)[E]> & ReadOwn;

/** {@link ownOf}, before the property's reader: `el`'s value as written, its parent's for `inherit` as {@link inheritedFrom}
 *  computes it, and null for none or another CSS-wide keyword. */
export function ownRaw<E extends ElementKind>(el: Element, _kind: E, prop: NoInfer<OwnRead<E>>): string | null {
  for (let at: Element | null = el; at; at = instanceParentOf(at)) {
    const own = declaredOf(at, prop);
    const word = own?.trim().toLowerCase();
    if (word === 'inherit') continue;
    if (own == null || CSS_WIDE_KEYWORDS.has(word!)) return null;
    return at === el ? own : inheritedFrom(at, own);
  }
  return null;
}

/** What `el`, an element of `kind`, sets `prop` to, read by the property's one reader. */
export function ownOf<E extends ElementKind, P extends OwnRead<E>>(
  el: Element, kind: E, prop: P, warn?: Warn, fontSize?: number,
): PropertyValue<P> | undefined {
  return readProperty(prop, ownRaw(el, kind, prop), warn, fontSize);
}
