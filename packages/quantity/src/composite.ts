import { catalogUnit, type CatalogUnit } from './catalog';
import { textOf, type Part } from './kind';
import { displayKindOf, partsHtml, partsOf, partsToHtml, present, type PresentOptions, type Presentation } from './present';
import { toneOf } from './tones';
import { amount, displayOf, tag, unitOf, type Display, type Quantity } from './quantity';
import { LEADING_MINUS, withoutBidiMarks } from './number';
import type { Unit } from './units';

/** Options for presenting a range. */
export interface RangeOptions extends PresentOptions {
  /** What goes between the ends. Default an en dash, spaced when an end shows a minus sign. */
  separator?: string;
  /** The separator read aloud. Default ` to `. */
  spokenSeparator?: string;
}

/** Options for presenting a vector. */
export interface VectorOptions extends PresentOptions {
  /** What goes between members. Default `, `. */
  separator?: string;
  /** A name before each member, by position: `['x', 'y']`. */
  labels?: readonly string[];
}

const SEPARATOR = 'separator';

/** Part types that say what a value is measured in, rather than how much. */
const MEASURE = new Set(['unit', 'percentSign']);

/** Whether a part shows nothing: space, or the bidi marks `Intl` writes beside a sign (`25٪` in `ar-EG` ends in one). */
const isBlank = (p: Part): boolean => p.type === 'literal' && withoutBidiMarks(p.value).trim() === '';

/** The trailing parts of a value that name its measure: `ft` in `2ft`, with any space around it.
 *  None for a value written in several units (`2m 5s`), whose last unit measures only its last term. */
function measureTail(parts: readonly Part[]): Part[] {
  let at = parts.length;
  while (at > 0 && (MEASURE.has(parts[at - 1]!.type) || isBlank(parts[at - 1]!))) at--;
  const tail = parts.slice(at);
  if (parts.slice(0, at).some((p) => MEASURE.has(p.type))) return [];
  return tail.some((p) => MEASURE.has(p.type)) ? tail : [];
}

/**
 * The unit a value's text takes from its display, or from its tag where the text writes it, as the catalog's entry
 * where the catalog knows it. A kind that scales by its tag writes units of its own, and one like `percent` ignores it.
 */
function shownUnit(q: Quantity, tail: string, fallback?: Display, options?: PresentOptions): CatalogUnit | Unit | undefined {
  const display = displayOf(q, fallback);
  const own = display?.unit;
  const tagged = unitOf(q);
  const writesTag = (): boolean => tagged !== undefined && displayKindOf(display).untaggedUnit === undefined
    && textOf(measureTail(partsOf(tag(amount(q), display), undefined, options))) !== tail;
  const name = typeof own === 'string' ? own : writesTag() ? tagged : undefined;
  return name === undefined ? undefined : catalogUnit(name) ?? name;
}

/** Whether two values, both closing on `tail`, measure the same thing, so writing it once loses nothing. */
function sameMeasure(from: Quantity, to: Quantity, tail: string, fallback?: Display, options?: PresentOptions): boolean {
  return displayOf(from, fallback)?.kind === displayOf(to, fallback)?.kind
    && shownUnit(from, tail, fallback, options) === shownUnit(to, tail, fallback, options);
}

/** Each end's own parts, with a measure both ends close on left off the first. */
function rangeEnds(from: Quantity, to: Quantity, fallback?: Display, options?: PresentOptions): [Part[], Part[]] {
  const a = partsOf(from, fallback, options);
  const b = partsOf(to, fallback, options);
  const tail = measureTail(a);
  const text = textOf(tail);
  const shared = tail.length > 0 && text === textOf(measureTail(b)) && sameMeasure(from, to, text, fallback, options);
  return [shared ? a.slice(0, a.length - tail.length) : a, b];
}

/** Part types that open on a value's minus sign, when it shows one. */
const SIGNED = new Set(['sign', 'number', 'infinity']);

/** Whether an end shows a minus sign: a negative that rounds to 0 shows none. */
function showsNegative(parts: readonly Part[]): boolean {
  return LEADING_MINUS.test(parts.find((p) => SIGNED.has(p.type))?.value ?? textOf(parts));
}

function rangeSeparator(a: readonly Part[], b: readonly Part[], options?: RangeOptions): string {
  return options?.separator ?? (showsNegative(a) || showsNegative(b) ? ' – ' : '–');
}

/**
 * A range as one run of parts: both ends under their own display, else
 * `fallback`, around a `separator` part. A unit or percent sign both ends
 * share is written once, after the second: `2–5ft`.
 */
export function rangeParts(from: Quantity, to: Quantity, fallback?: Display, options?: RangeOptions): Part[] {
  const [a, b] = rangeEnds(from, to, fallback, options);
  return [...a, { type: SEPARATOR, value: rangeSeparator(a, b, options) }, ...b];
}

/** A range as text, spoken text, and HTML: a `data-composite="range"` span
 *  holding a `<data value>` for each end and a `separator` part between. */
export function presentRange(from: Quantity, to: Quantity, fallback?: Display, options?: RangeOptions): Presentation {
  const [a, b] = rangeEnds(from, to, fallback, options);
  const separator = rangeSeparator(a, b, options);
  const spoken = [from, to].map((q) => present(q, fallback, options).spoken);
  return {
    text: `${textOf(a)}${separator}${textOf(b)}`,
    spoken: spoken.join(options?.spokenSeparator ?? ' to '),
    html: compositeHtml('range', [
      partsToHtml(amount(from), a, toneOf(from, fallback)),
      partsToHtml(amount(to), b, toneOf(to, fallback)),
    ], separator),
  };
}

/** A vector as one run of parts: every member under its own display, else
 *  `fallback`, with a `separator` part between and a `label` part before each
 *  member that has one. */
export function vectorParts(members: readonly Quantity[], fallback?: Display, options?: VectorOptions): Part[] {
  const separator = options?.separator ?? ', ';
  return members.flatMap((q, i) => [
    ...(i > 0 ? [{ type: SEPARATOR, value: separator }] : []),
    ...labelParts(options?.labels?.[i]),
    ...partsOf(q, fallback, options),
  ]);
}

/** A vector as text, spoken text, and HTML: a `data-composite="vector"` span
 *  holding a `<data value>` for each member. */
export function presentVector(members: readonly Quantity[], fallback?: Display, options?: VectorOptions): Presentation {
  const separator = options?.separator ?? ', ';
  const label = (i: number): string => textOf(labelParts(options?.labels?.[i]));
  return {
    text: textOf(vectorParts(members, fallback, options)),
    spoken: members.map((q, i) => `${label(i)}${present(q, fallback, options).spoken}`).join(separator),
    html: compositeHtml(
      'vector',
      members.map((q, i) => `${partsHtml(labelParts(options?.labels?.[i]))}${present(q, fallback, options).html}`),
      separator,
    ),
  };
}

function labelParts(label: string | undefined): Part[] {
  return label === undefined ? [] : [{ type: 'label', value: label }, { type: 'literal', value: ' ' }];
}

function compositeHtml(kind: string, members: readonly string[], separator: string): string {
  const between = partsHtml([{ type: SEPARATOR, value: separator }]);
  return `<span data-composite="${kind}">${members.join(between)}</span>`;
}
