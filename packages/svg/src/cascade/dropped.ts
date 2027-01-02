/**
 * Reporting what an element sets and the parser drops: each property, whether an attribute, a `style`, or a stylesheet
 * set it, and each attribute that is no property.
 */
import { bagOf, excuseOf, getOwn, vocabulary, type KeyRule, type Vocabulary, type Warnings } from '@weasel-js/registry';
import { ATTRIBUTES, unset } from './attributes';
import { declarationsOf, setsOwn, unreadAttributesOf, type StyleContext } from './cascade';
import { DECORATION, OWN, type ElementKind } from './own';
import { PROPERTIES } from '../properties/properties';
import { DECORATION_RESETS } from '../properties/textDecoration';
import { tagOf } from '../read/svgTag';
import { instanceParentOf } from './useInstances';
import { UNREAD_INHERITED, type InheritedRule, type LeafKind } from '../properties/unreadProperties';

import { dashPattern, resolveScreenLength, type MarkerRef } from '@weasel-js/paint';
import { atFragment } from '../references/fragment';
import type { SvgPaint, SvgStroke } from '../types';

/** The sentence naming every property no table lists. */
export const UNKNOWN_PROPERTIES = 'CSS properties this reader does not know were dropped';
/** The sentence naming every attribute no table lists. */
export const UNKNOWN_ATTRIBUTES = 'SVG attributes this reader does not know were dropped';

/** Vendor-prefixed names, and the families CSS lays out a page's boxes with, which no element of a drawing is one of. */
const skip = (name: string): boolean => /^(?:-|(?:margin|padding|border|outline|flex|grid|inset|min|max|justify|align|place|column|scroll|overscroll|page|break|list-style|table|transition|animation|container|background|mask|caret|perspective|object)-|(?:margin|padding|border|outline|flex|grid|inset|gap|float|clear|order|position|top|right|bottom|left|z-index|vertical-align|box-sizing|box-shadow|transition|columns|content|zoom|resize|appearance|contain|src|quotes|color-scheme|accent-color|forced-color-adjust|print-color-adjust)$)/.test(name);

const PLACES = { inert: 'read off the elements it places, by `geometryAttribute` and `transformOf`' } as const;
/** CSS for what an attribute usually says. */
const PLACING = {
  'x': PLACES, 'y': PLACES, 'width': PLACES, 'height': PLACES, 'cx': PLACES, 'cy': PLACES, 'r': PLACES, 'rx': PLACES, 'ry': PLACES, 'd': PLACES,
  'transform': PLACES, 'transform-origin': PLACES, 'transform-box': PLACES,
} as const;

const inherited = Object.fromEntries(Object.entries(PROPERTIES).filter(([, def]) => def.inherits)
  .map(([name]) => [name, { inert: 'reported, if it is lost, of what draws under it' }]));

const VOCABULARIES = Object.fromEntries(Object.entries(OWN).map(([kind, rules]) => [
  kind, vocabulary<Readonly<Record<string, KeyRule>>>({ ...inherited, ...PLACING, ...rules }, { unset, skip }),
])) as Readonly<Record<ElementKind, Vocabulary<Readonly<Record<string, KeyRule>>>>>;

interface Loss { readonly prop: string; readonly lost: string; readonly excused: Extract<InheritedRule, { lost: string }>['unless'] }
const lossesOn = (kind: LeafKind): readonly Loss[] => Object.entries(UNREAD_INHERITED as Readonly<Record<string, InheritedRule>>)
  .flatMap(([prop, rule]) => (prop !== 'paint-order' && rule.lost !== undefined && rule.on.includes(kind) ? [{ prop, lost: rule.lost, excused: excuseOf(rule) }] : []));
/** What each kind loses of a property it inherits. */
const INHERITED_LOSSES: Partial<Readonly<Record<ElementKind, readonly Loss[]>>> = {
  shape: lossesOn('shape'), image: lossesOn('image'), text: lossesOn('text'), tspan: lossesOn('tspan'), gradient: lossesOn('gradient'),
};

/** Where each document being read reports what it drops. */
const sinks = new WeakMap<Document, Warnings>();

/** Report what is dropped of `doc`'s elements to `warnings`. */
export function reportDropped(doc: Document, warnings: Warnings): void {
  sinks.set(doc, warnings);
}

const asWritten = (value: string): string => value;

/** Whether the line text `el` takes from an element around it is given a style, color, or thickness there, which `OWN`
 *  leaves unsaid of a container, as it may hold no text. */
function losesHandedDecoration(el: Element): boolean {
  if (setsOwn(el, 'text-decoration-line')) return false;
  let from = instanceParentOf(el);
  while (from && !setsOwn(from, 'text-decoration-line')) from = instanceParentOf(from);
  const declared = from && declarationsOf(from);
  return declared !== null && Object.keys(DECORATION_RESETS).some((prop) => {
    const value = declared.get(prop);
    return value !== undefined && !unset(value) && !DECORATION.unless(value, (k) => declared.get(k));
  });
}

/** Report what `el`, read as `kind`, sets and the parser drops; `style` is the cascade on it, which says what it loses of
 *  what it inherits. Nothing is said of an element in a document {@link reportDropped} was not given. */
export function noteDropped(el: Element, kind: ElementKind, style?: StyleContext): void {
  const warnings = sinks.get(el.ownerDocument);
  if (warnings === undefined) return;
  const declared = declarationsOf(el);
  if (declared.size > 0) bagOf(VOCABULARIES[kind], declared, asWritten, warnings, UNKNOWN_PROPERTIES);
  const names = unreadAttributesOf(el);
  if (names !== undefined) bagOf(ATTRIBUTES, names.map((n) => [n, el.getAttribute(n) ?? ''] as const), asWritten, warnings, UNKNOWN_ATTRIBUTES);
  const losses = INHERITED_LOSSES[kind];
  if (style === undefined || losses === undefined) return;
  if ((kind === 'text' || kind === 'tspan') && style['text-decoration-line'] !== undefined && losesHandedDecoration(el)) warnings.add(DECORATION.lost);
  const around: Readonly<Record<string, string | undefined>> = style;
  const fillable = tagOf(el) !== 'line';
  for (const { prop, lost, excused } of losses) {
    const value = getOwn(around, prop);
    if (value !== undefined && !unset(value) && excused?.(value, (k) => getOwn(around, k), fillable) !== true) warnings.add(lost);
  }
}

const DEFAULT_PAINT_ORDER = ['fill', 'stroke', 'markers'] as const;

function paintShows(paint: SvgPaint): boolean {
  return paint.kind !== 'none' && ((paint.kind === 'solid' ? paint.opacity : paint.paint.opacity) ?? 1) > 0;
}

function markerShows(ref: MarkerRef | undefined, el: Element): boolean {
  if (ref === undefined) return false;
  if (typeof ref !== 'string' && ref.drawing !== undefined) return true;
  const key = typeof ref === 'string' ? ref : ref.key;
  return atFragment(key, (id) => el.ownerDocument.getElementById(id))?.localName === 'marker';
}

/** A change of paint order only matters between parts that draw. */
export function notePaintOrder(el: Element, style: StyleContext, fill: SvgPaint | undefined, stroke: SvgStroke | undefined): void {
  const value = style['paint-order'];
  if (value === undefined || unset(value)) return;
  const warnings = sinks.get(el.ownerDocument);
  if (!warnings) return;
  const order = value.toLowerCase().split(/\s+/).filter((w) => w === 'fill' || w === 'stroke' || w === 'markers');
  for (const part of DEFAULT_PAINT_ORDER) if (!order.includes(part)) order.push(part);
  const filled = el.localName !== 'line' && (fill === undefined || paintShows(fill));
  const stroked = stroke !== undefined && paintShows(stroke.paint) && resolveScreenLength(stroke.width, 1) > 0
    && dashPattern(stroke.dash) !== 'non-finite';
  const marked = stroke !== undefined && (markerShows(stroke.markerStart, el) || markerShows(stroke.markerMid, el) || markerShows(stroke.markerEnd, el));
  type PaintedPart = (typeof DEFAULT_PAINT_ORDER)[number];
  const before = (a: PaintedPart, b: PaintedPart): boolean => order.indexOf(a) < order.indexOf(b);
  if ((filled && stroked && !before('fill', 'stroke'))
    || (marked && ((filled && !before('fill', 'markers')) || (stroked && !before('stroke', 'markers'))))) {
    warnings.add(UNREAD_INHERITED['paint-order'].lost);
  }
}
