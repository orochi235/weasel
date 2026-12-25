import { createReflectable, type Reflection } from '@weasel-js/registry';
import { escapeMarkup, spokenSign, textOf, type DisplayKind, type FormatContext, type Part } from './kind';
import { compactKind, decimalKind, integerKind } from './kinds/plain';
import { fractionKind, multiplierKind, percentKind, ratioKind } from './kinds/proportion';
import { zoomKind } from './kinds/zoom';
import { bytesKind, currencyKind, unitKind } from './kinds/measure';
import { durationKind } from './kinds/duration';
import { ordinalKind, romanKind } from './kinds/numeral';
import { scientificKind } from './kinds/scientific';
import { instantKind, relativeKind } from './kinds/time';
import { infinityParts, infinityWord, readInfinity } from './infinity';
import { parseNumberIn } from './number';
import { defaultLocale } from './localized';
import { amount, displayOf, unitOf, type Display, type Quantity } from './quantity';
import { spokenTone, toneAt, type ValueTone } from './tones';
import type { Unit } from './units';

// Seeded from a static table rather than by each kind registering itself at import, so the package stays
// free of side effects and a bundler can drop what nobody imports.
const KINDS = createReflectable<DisplayKind<never>>({ name: 'display kinds' });
for (const k of [
  decimalKind, integerKind, compactKind, scientificKind,
  percentKind, fractionKind, ratioKind, multiplierKind, zoomKind,
  unitKind, currencyKind, durationKind, bytesKind, instantKind, relativeKind,
  romanKind, ordinalKind,
]) KINDS.push(k.kind, k as DisplayKind<never>, { source: 'kit', fallback: true });

/** Every display kind by its `kind` tag: the built-ins (source `'kit'`) and what {@link registerDisplayKind}
 *  added, a later registration shadowing an earlier one. */
export const displayKindRegistry: Reflection<DisplayKind<never>> = KINDS.reflection;

/**
 * Adds a display kind, or replaces a built-in one — the way to swap in a words
 * library for `fraction`'s spoken form (`{ ...fractionKind, speak }`). Returns
 * a function that removes it again, restoring whatever it shadowed.
 */
export function registerDisplayKind<D extends Display>(kind: DisplayKind<D>): () => void {
  return KINDS.push(kind.kind, kind as unknown as DisplayKind<never>);
}

/**
 * The kind behind `display`. An unknown kind resolves to `decimal` rather than
 * throwing: a document saved by an app with a custom kind still opens in one
 * without it, and its tag survives untouched.
 */
export function displayKindOf(display: Display | undefined): DisplayKind<Display> {
  return resolutionOf(display).kind;
}

/** A display's kind and what that kind is handed: `decimal`'s for no display, and for a kind not registered,
 *  `decimal` with none of the missing kind's options, which mean nothing to it, but the `infinity` and `tones` every
 *  kind honors. `decimal` is whichever kind is registered under it, a replacement as much as the built-in. */
export function resolutionOf(display: Display | undefined): { kind: DisplayKind<Display>; display: Display } {
  if (display === undefined) display = DEFAULT_DISPLAY;
  const kind = KINDS.get(display.kind);
  if (kind !== undefined) return { kind: kind as unknown as DisplayKind<Display>, display };
  const fallback: { kind: string; infinity?: Display['infinity']; tones?: Display['tones'] } = { kind: 'decimal' };
  if (display.infinity !== undefined) fallback.infinity = display.infinity;
  if (display.tones !== undefined) fallback.tones = display.tones;
  return { kind: (KINDS.get('decimal') ?? decimalKind) as unknown as DisplayKind<Display>, display: fallback };
}

/** Options for presenting or parsing a quantity. */
export interface PresentOptions {
  /** BCP 47 locale. Defaults to {@link defaultLocale}: the browser's, else `en-US`. */
  locale?: string;
}

/** A quantity as text, spoken text, HTML and, where its kind has one, MathML. */
export interface Presentation {
  text: string;
  spoken: string;
  /** Unstyled: a `<data value>` wrapping one `<span data-part>` per named part. A toned value's `<data>` carries
   *  `data-tone`, the tone's name or else its index, for a stylesheet to color. */
  html: string;
  mathml?: string;
  /** The display's `form` is `stacked` and there is a `mathml` form: a
   *  renderer that draws MathML draws it in place of `html`. */
  stacked?: true;
  /** The value's tone, when its display has `tones`. */
  tone?: ValueTone;
}

const DEFAULT_DISPLAY: Display = { kind: 'decimal' };

/** The context a kind formats `q` in: the locale, and the unit `q` is tagged with. */
export function contextFor(q: Quantity, options: PresentOptions | undefined): FormatContext {
  const unit = unitOf(q);
  const locale = options?.locale ?? defaultLocale();
  return unit === undefined ? { locale } : { locale, unit };
}

/** Parts as the unstyled HTML fragment {@link Presentation.html} describes. */
export function partsToHtml(value: number, parts: readonly Part[], tone?: ValueTone): string {
  const toned = tone === undefined ? '' : ` data-tone="${escapeMarkup(tone.name ?? String(tone.index))}"`;
  return `<data value="${escapeMarkup(String(value))}"${toned}>${partsHtml(parts)}</data>`;
}

/** Parts as HTML with no `<data>` around them: a `<span data-part>` per named part. */
export function partsHtml(parts: readonly Part[]): string {
  return parts
    .map((p) => (p.type === 'literal' ? escapeMarkup(p.value) : `<span data-part="${escapeMarkup(p.type)}">${escapeMarkup(p.value)}</span>`))
    .join('');
}

/** Parts of `q` under its own display, else `fallback`, else `decimal`. */
export function partsOf(q: Quantity, fallback?: Display, options?: PresentOptions): Part[] {
  const display = displayOf(q, fallback) ?? DEFAULT_DISPLAY;
  const value = amount(q);
  if (isInfinite(value)) return infinityParts(value, display);
  const shown = resolutionOf(display);
  return shown.kind.format(value, shown.display, contextFor(q, options));
}

/** `q` as text, spoken text, HTML and MathML. See {@link qty} for one at a time. */
export function present(q: Quantity, fallback?: Display, options?: PresentOptions): Presentation {
  const display = displayOf(q, fallback) ?? DEFAULT_DISPLAY;
  const { kind, display: handed } = resolutionOf(display);
  const value = amount(q);
  const tone = display.tones === undefined ? undefined : toneAt(display.tones, value);
  const toned = (out: Presentation): Presentation => {
    if (tone === undefined) return out;
    return { ...out, spoken: spokenTone(out.spoken, tone, display.tones), tone };
  };
  if (isInfinite(value)) {
    const word = infinityWord(display, value > 0 ? 1 : -1);
    return toned({ text: word.text, spoken: word.spoken, html: partsToHtml(value, infinityParts(value, display), tone) });
  }
  const ctx = contextFor(q, options);
  const parts = kind.format(value, handed, ctx);
  const text = textOf(parts);
  const out: Presentation = {
    text,
    spoken: kind.speak ? kind.speak(value, handed, ctx) : spokenSign(text, ctx.locale),
    html: partsToHtml(value, parts, tone),
  };
  const mathml = kind.mathml?.(value, handed, ctx);
  if (mathml !== undefined) {
    out.mathml = mathml;
    // Asked of what the kind was handed: a missing kind's `form` means nothing to the `decimal` standing in for it.
    if (handed.form === 'stacked') out.stacked = true;
  }
  return toned(out);
}

function isInfinite(value: number): boolean {
  return value === Infinity || value === -Infinity;
}

/** Typed text read through `display`: NaN when it does not read. ±Infinity
 *  reads from the display's own word for it, and from `∞` or `infinity`. */
export function parseAs(text: string, display?: Display, options?: PresentOptions & { unit?: Unit }): number {
  const { kind, display: d } = resolutionOf(display ?? DEFAULT_DISPLAY);
  const ctx: FormatContext = { locale: options?.locale ?? defaultLocale() };
  const infinite = readInfinity(text, d, ctx.locale);
  if (infinite !== undefined) return infinite;
  if (options?.unit !== undefined) ctx.unit = options.unit;
  return kind.parse ? kind.parse(text, d, ctx) : parseNumberIn(text, undefined, ctx.locale);
}
