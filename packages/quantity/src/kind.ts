import type { Display } from './quantity';
import type { Unit } from './units';
import { intlPartText, LEADING_MINUS, numberTextIn, signed, unsignedZero } from './number';

export { signed };

/**
 * One run of a formatted value, named for what it is: `number`, `unit`,
 * `currency`, `numerator`, `literal`. The HTML serialization marks each
 * non-literal run with `data-part`, which is the whole styling surface.
 */
export interface Part {
  type: string;
  value: string;
}

/** What formatting and parsing need beyond the value and its display. */
export interface FormatContext {
  /** BCP 47 locale. Default `en-US`. */
  locale: string;
  /** The unit the value is measured in, from its tag. */
  unit?: Unit;
}

/**
 * The behavior behind one `Display.kind`. `format` is required; `speak`
 * defaults to the formatted text, `parse` to `parseNumber`, and `mathml` to
 * nothing, which means the kind has no MathML form.
 */
export interface DisplayKind<D extends Display = Display> {
  kind: D['kind'];
  /** The unit an untagged value counts in, for a kind that reads its tag's unit: `s` for a duration, whose
   *  untagged value is seconds. `qty(…).to` converts such a value from it. Absent, an untagged value
   *  counts in whatever system it is converted through, in its base unit. */
  untaggedUnit?: Unit;
  format(value: number, display: D, ctx: FormatContext): Part[];
  speak?(value: number, display: D, ctx: FormatContext): string;
  parse?(text: string, display: D, ctx: FormatContext): number;
  mathml?(value: number, display: D, ctx: FormatContext): string | undefined;
  /**
   * How long until `format`'s text changes for a value moving at `rate` (value units per unit of time), in that
   * unit of time; Infinity when it never will. A kind without one is searched by `format` alone
   * ({@link nextChangeFor}), which finds only a change that holds, so a kind whose text can return to an earlier
   * text gives its own. Answer a time at or just past the change, never before it.
   */
  nextChange?(value: number, rate: number, display: D, ctx: FormatContext): number;
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as const;

/** `s` safe to interpolate into the HTML and MathML the kinds write. */
export function escapeMarkup(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ESCAPES[c as keyof typeof ESCAPES]);
}

/** Parts joined into plain text. */
export function textOf(parts: readonly Part[]): string {
  return parts.map((p) => p.value).join('');
}

/** A number run from `Intl`, with the real minus sign. */
export function numberPart(value: number, locale: string, options?: Intl.NumberFormatOptions): Part {
  return { type: 'number', value: unsignedZero(value, (n) => numberTextIn(n, locale, options)) };
}

/** The word for a minus sign, by language, where quantity knows it. */
const MINUS_WORDS = new Map([
  ['de', 'minus'], ['es', 'menos'], ['fr', 'moins'], ['it', 'meno'], ['ja', 'マイナス'], ['ko', '마이너스'],
  ['nl', 'min'], ['pl', 'minus'], ['pt', 'menos'], ['ru', 'минус'], ['sv', 'minus'], ['zh', '负'],
]);

/** A leading minus sign read aloud: `−3` is spoken `minus 3`, which a screen
 *  reader otherwise renders as a dash or drops. Given `locale`, the word is in its language where quantity knows
 *  it, for text `Intl` wrote in that language; English otherwise, as the rest of quantity's speech is. */
export function spokenSign(text: string, locale?: string): string {
  const language = locale === undefined ? undefined : new Intl.Locale(locale).language;
  const word = (language === undefined ? undefined : MINUS_WORDS.get(language)) ?? 'minus';
  return text.replace(LEADING_MINUS, `${word} `);
}

/** `singular` or `plural` for `value`, by the locale's plural rules, to every place `value` holds up to quantity's
 *  cap of 20, so `1.0001` is plural. */
export function plural(value: number, locale: string, singular: string, pluralForm: string): string {
  return new Intl.PluralRules(locale, { maximumFractionDigits: 20 }).select(value) === 'one' ? singular : pluralForm;
}

/**
 * `Intl.NumberFormat`'s parts, with the digit runs — sign, integer, group,
 * decimal, fraction, and a scientific exponent — merged into one `number` part, so a styling layer sees
 * the number as one thing and its unit or symbol as another.
 */
export function intlParts(value: number, locale: string, options: Intl.NumberFormatOptions): Part[] {
  const out: Part[] = [];
  const nf = new Intl.NumberFormat(locale, options);
  const shown = value <= 0 && nf.format(value) === nf.format(-0) ? 0 : value;
  for (const p of nf.formatToParts(shown)) {
    const type = DIGIT_RUNS.has(p.type) ? 'number' : p.type;
    const v = intlPartText(p);
    const last = out[out.length - 1];
    if (type === 'number' && last?.type === 'number') last.value += v;
    else out.push({ type, value: v });
  }
  return out;
}

const DIGIT_RUNS = new Set([
  'minusSign', 'plusSign', 'integer', 'group', 'decimal', 'fraction',
  'exponentSeparator', 'exponentMinusSign', 'exponentInteger',
]);
