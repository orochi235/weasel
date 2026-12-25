import { addDecimals, entryScale, withSpellings, type UnitEntry, type UnitTable } from './units';
import { roundToPlaces } from './places';
import { remembered } from './memo';

/**
 * The real MINUS SIGN (U+2212), which display formatting uses instead of the
 * ASCII HYPHEN-MINUS (U+002D) that `toLocaleString` and template literals
 * produce. It is the same visual width as `+`, so columns of signed numbers
 * align.
 */
export const MINUS_SIGN = '−';

/** `-` swapped for {@link MINUS_SIGN} at the front of already-formatted text,
 *  past the bidi marks some locales write before a sign (`؜-` in `ar-EG`). */
export function signed(text: string): string {
  return text.replace(LEADING_HYPHEN, `$1${MINUS_SIGN}`);
}

const LEADING_HYPHEN = /^([\u061c\u200e\u200f]*)-/;

/** The text of one of `Intl`'s parts, a minus sign written {@link MINUS_SIGN}, an exponent's as much as the number's. */
export function intlPartText({ type, value }: Intl.NumberFormatPart): string {
  return type === 'minusSign' || type === 'exponentMinusSign' ? value.replace('-', MINUS_SIGN) : value;
}

/** `value` as `Intl` writes it in `locale`, its minus sign {@link MINUS_SIGN} wherever it falls: after the `\u20ac`
 *  of a Dutch currency amount as much as at the front. */
export function numberTextIn(value: number, locale: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(locale, options).formatToParts(value).map(intlPartText).join('');
}

/** Whether `text` starts with a minus sign, either spelling, past any bidi marks before it. */
export const LEADING_MINUS = /^[\u061c\u200e\u200f]*[-\u2212]/;

/**
 * `value` through `format`, with a negative that rounds to zero shown as the
 * zero it reads as: −0.0004 at two places is `0`, not `−0`.
 */
export function unsignedZero(value: number, format: (n: number) => string): string {
  const shown = format(value);
  return value <= 0 && shown === format(-0) ? format(0) : shown;
}

/**
 * Parses a string that may carry {@link MINUS_SIGN} in place of the ASCII
 * hyphen, as `Number` does otherwise: JavaScript's numeric syntax, so empty
 * text is 0, and a group separator, a decimal mark other than `.`, or digits
 * other than `0`–`9` are NaN. That makes it the inverse of {@link formatNumber}
 * only in a locale that writes Latin digits and a `.` decimal (`en-US`), and
 * only for values written without grouping: `1,5` from `de-DE` is NaN.
 * {@link parseNumber} reads any locale's grouped or ungrouped form back.
 */
export function parseSignedNumber(text: string): number {
  return Number(hyphenated(text));
}

/** `text` with every {@link MINUS_SIGN} an ASCII hyphen: an exponent's sign as well as the number's. */
const hyphenated = (text: string): string => text.replaceAll(MINUS_SIGN, '-');

const DECIMAL_NUMBER = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i;

/** Powers of ten a typed magnitude suffix stands for. */
const EXPONENTS: Record<string, number> = { k: 3, m: 6, b: 9, t: 12 };

/** {@link formatCompact} in a given locale. */
export function formatCompactIn(value: number, places: number, locale: string): string {
  if (!Number.isFinite(value)) return signed(String(value));
  if (belowCompact(value, places)) {
    const plain = { useGrouping: false, minimumFractionDigits: places, maximumFractionDigits: places };
    return signed(unsignedZero(value, (n) => n.toLocaleString(locale, plain)));
  }
  let parts = COMPACT_EN.formatToParts(Math.abs(value));
  const of = (type: string) => parts.filter((p) => p.type === type).map((p) => p.value).join('');
  // Intl's English suffixes stop at T; past 999T the same three figures go in exponent notation, which parses back.
  const beyond = of('integer').replaceAll(',', '').length > 3;
  if (beyond) parts = SCIENTIFIC_EN.formatToParts(Math.abs(value));
  const shown = of('fraction').length;
  const magnitude = Number(`${of('integer').replaceAll(',', '')}.${of('fraction') || '0'}`);
  const mantissa = numberTextIn(value < 0 ? -magnitude : magnitude, locale, { minimumFractionDigits: shown, maximumFractionDigits: shown });
  const suffix = beyond ? `e${Number(of('exponentInteger')).toLocaleString(locale, { useGrouping: false })}` : of('compact');
  return `${mantissa}${suffix}`;
}

const SIGNIFICANT_3 = { minimumSignificantDigits: 3, maximumSignificantDigits: 3 } as const;
const COMPACT_EN = new Intl.NumberFormat('en-US', { notation: 'compact', ...SIGNIFICANT_3 });
const SCIENTIFIC_EN = new Intl.NumberFormat('en-US', { notation: 'scientific', ...SIGNIFICANT_3 });

/** Whether `value` shows below a thousand at `places` places, where a compact
 *  readout writes it plain. Asked of the value as shown: 999.6 reads `1000`. */
export function belowCompact(value: number, places: number): boolean {
  return Math.abs(roundToPlaces(value, places)) < 1000;
}

/**
 * {@link parseNumber} in a given locale. Given `format`, a number reads first in the separators `locale` writes under
 * it (a Swiss franc amount in `fr-CH` groups and marks its decimal unlike a plain number), then as a plain number.
 */
export function parseNumberIn(
  text: string,
  units: Readonly<UnitTable> | undefined,
  locale: string,
  format?: Intl.NumberFormatOptions,
): number {
  if (format !== undefined) {
    const n = readNumber(delocalized(text, locale, format), units);
    if (!Number.isNaN(n)) return n;
  }
  const n = readNumber(delocalized(text, locale), units);
  return Number.isNaN(n) && locale !== 'en-US' ? readNumber(delocalized(latinDigits(text, locale), 'en-US'), units) : n;
}

/** `n`, or NaN when it is infinite: an infinity reads only from a word for it, never from digits. */
export const finiteOrNaN = (n: number): number => (Number.isFinite(n) ? n : Number.NaN);

/** `parseNumber` once every number in the text is in `en-US` form with no grouping. */
function readNumber(text: string, units?: Readonly<UnitTable>): number {
  if (units) {
    units = withSpellings(units);
    const trimmed = text.trim();
    const named = unitNames(units);
    const unit = unitEndingAt(trimmed, trimmed.length, named);
    if (unit !== undefined) {
      const terms = compoundTermsOf(trimmed, named);
      if (terms !== undefined && terms.length > 1) return finiteOrNaN(compoundValue(terms, trimmed));
      const [name, entry] = unit;
      const { factor, offset } = entryScale(entry);
      return finiteOrNaN(addDecimals(scaled(readNumber(trimmed.slice(0, -name.length)), factor), offset));
    }
  }
  let t = hyphenated(text.trim());
  const suffix = t.slice(-1).toLowerCase();
  const exponent = Object.hasOwn(EXPONENTS, suffix) ? EXPONENTS[suffix] : undefined;
  if (exponent !== undefined) t = t.slice(0, -1).trimEnd();
  // `Number` alone also reads `0x10`, `0b11`, and `1e400`, none of which is a typed amount.
  if (!DECIMAL_NUMBER.test(t)) return Number.NaN;
  // Scaled through the exponent rather than by multiplying: 1.1 * 1000 is 1100.0000000000002.
  const [mantissa, power = '0'] = t.toLowerCase().split('e');
  const n = Number(exponent === undefined ? t : `${mantissa}e${Number(power) + exponent}`);
  return finiteOrNaN(n);
}

interface NumberShape {
  /** A run of digits and separators in a text, a candidate number. */
  run: RegExp;
  /** Whether a run is a whole number in the locale's form. */
  whole: RegExp;
  group: RegExp;
  decimal: string;
  /** The locale's own digits, where they are not `0`–`9`, each mapped to its Latin one. */
  digits?: { pattern: RegExp; latin: ReadonlyMap<string, string> };
}

const shapes = new Map<string, NumberShape>();

/**
 * How `locale` writes a number, read off `Intl`: its separators and group sizes (`12,34,567` in `en-IN`). Given
 * `format`, those it writes under it, such as a currency's.
 */
function shapeOf(locale: string, format?: Intl.NumberFormatOptions): NumberShape {
  return remembered(shapes, format === undefined ? locale : `${locale} ${JSON.stringify(format)}`, () => readShape(locale, format));
}

function readShape(locale: string, format?: Intl.NumberFormatOptions): NumberShape {
  // One decimal always, so a currency written without one (`JPY`) still names its mark.
  const options = format === undefined ? undefined : { ...format, minimumFractionDigits: 1, maximumFractionDigits: 1 };
  const parts = new Intl.NumberFormat(locale, options).formatToParts(123_456_789.5);
  // Counted in code points: a digit outside the BMP (`𝟏` in `-u-nu-mathbold`) is two code units.
  const sizes = parts.filter((p) => p.type === 'integer').map((p) => [...p.value].length);
  const primary = sizes.at(-1)!;
  const secondary = sizes.length > 2 ? sizes.at(-2)! : primary;
  const groupChar = parts.find((p) => p.type === 'group')?.value ?? ',';
  const decimal = parts.find((p) => p.type === 'decimal')?.value ?? '.';
  // CLDR versions disagree between a straight and a curly apostrophe, as keyboards do.
  const g = /\s/.test(groupChar) ? String.raw`\s` : /['’]/.test(groupChar) ? `'’` : escapeClass(groupChar);
  const own = [...new Intl.NumberFormat(locale, { useGrouping: false }).format(9_876_543_210)].reverse();
  const digits = own.join('') === '0123456789'
    ? undefined
    : { pattern: new RegExp(`[${own.join('')}]`, 'gu'), latin: new Map(own.map((c, i) => [c, String(i)])) };
  const d = escapeClass(decimal);
  const integer = String.raw`\d{1,${secondary}}(?:[${g}]\d{${secondary}})*[${g}]\d{${primary}}|\d*`;
  return {
    run: new RegExp(String.raw`(?:\d|[${d}]\d)(?:[\d${g}${d}]*\d)?[${d}]?`, 'g'),
    whole: new RegExp(String.raw`^(?:${integer})(?:[${d}]\d*)?$`),
    group: new RegExp(`[${g}]`, 'g'),
    decimal,
    digits,
  };
}

export const escapeClass = (c: string) => c.replace(/[\\\]^-]/g, '\\$&');

/** `text` with each number in `locale`'s form rewritten ungrouped with a `.` decimal, and the rest untouched. */
function delocalized(text: string, locale: string, format?: Intl.NumberFormatOptions): string {
  const shape = shapeOf(locale, format);
  return latinDigits(text, locale).replace(shape.run, (run) =>
    shape.whole.test(run) ? run.replace(shape.group, '').replace(shape.decimal, '.') : run,
  );
}

/**
 * `text` with `locale`'s own digits written `0`–`9` and the bidi marks `Intl`
 * puts around a sign (`؜-` in `ar-EG`) dropped.
 */
export function latinDigits(text: string, locale: string): string {
  const { digits } = shapeOf(locale);
  const t = withoutBidiMarks(text);
  return digits ? t.replace(digits.pattern, (c) => digits.latin.get(c)!) : t;
}

const BIDI_MARKS = /[\u061c\u200e\u200f]/g;

/** `text` without the bidi marks `Intl` puts around a sign (`؜-` in `ar-EG`). */
export const withoutBidiMarks = (text: string): string => text.replace(BIDI_MARKS, '');

/** The mark `locale` writes before a fraction: `.` in `en-US`, `,` in `de-DE`. */
export const decimalOf = (locale: string): string => shapeOf(locale).decimal;

/** Suffixes a person may type, each mapped to its conversion into the shown unit. */
export type { UnitTable };


/** Divided by the reciprocal below 1, where it is finite: 12 * 0.1 is 1.2000000000000002, 12 / 10 is 1.2. */
function scaled(n: number, factor: number): number {
  const reciprocal = 1 / factor;
  return factor < 1 && Number.isFinite(reciprocal) ? n / reciprocal : n * factor;
}

/** One `<number><unit>` term of a compound value: its unsigned number's text, and its unit. */
interface Term {
  number: string;
  unit: [string, UnitEntry];
}

/**
 * The terms of `text`, in reading order, when every unit name in it closes a
 * `<number><unit>` term — which is what tells `5ft 3in` from a malformed
 * `5ft 3`. Undefined when the text is not a run of whole terms.
 */
function compoundTermsOf(text: string, named: readonly [string, UnitEntry][]): Term[] | undefined {
  const terms: Term[] = [];
  // Walked as an index from the end, without slicing or a regex, so it runs in time linear in the text.
  let end = blankBefore(text, text.length);
  while (end > 0) {
    const unit = unitEndingAt(text, end, named);
    if (unit === undefined) return undefined;
    const numberEnd = blankBefore(text, end - unit[0].length);
    const start = termNumberEndingAt(text, numberEnd);
    if (start === undefined) return undefined;
    terms.push({ number: text.slice(start, numberEnd), unit });
    end = blankBefore(text, start);
    // A sign leads the whole value, so it ends the walk rather than a term.
    if (end === 1 && (text[0] === '-' || text[0] === '+' || text[0] === MINUS_SIGN)) end = 0;
  }
  return terms.length === 0 ? undefined : terms.reverse();
}

/** Where the run of whitespace ending at `end` starts. */
function blankBefore(text: string, end: number): number {
  while (end > 0 && /\s/.test(text[end - 1]!)) end--;
  return end;
}

const isDigit = (c: string | undefined) => c !== undefined && c >= '0' && c <= '9';

/**
 * Where the longest unsigned number ending at `end` starts, if one does: digits with an optional `.` and fraction
 * (`5`, `5.`, `5.25`), or a fraction alone (`.25`), as a single term reads them.
 */
function termNumberEndingAt(text: string, end: number): number | undefined {
  let at = end;
  if (text[at - 1] === '.') {
    at--;
    while (isDigit(text[at - 1])) at--;
    return at === end - 1 ? undefined : at;
  }
  while (isDigit(text[at - 1])) at--;
  if (at === end) return undefined;
  if (text[at - 1] !== '.') return at;
  at--;
  while (isDigit(text[at - 1])) at--;
  return at;
}

/**
 * `5ft 3in` as one number in the shown unit. Every term scales and they sum;
 * a leading sign carries across all of them, so `-5ft 3in` is −63in and not
 * −57. Offsets have no meaning in a sum — 1K + 2degC is not a temperature —
 * so a term carrying one makes the whole value unreadable.
 */
function compoundValue(terms: readonly Term[], text: string): number {
  const sign = /^\s*[-\u2212]/.test(text) ? -1 : 1;
  let total = 0;
  for (const { number, unit: [, entry] } of terms) {
    const { factor, offset } = entryScale(entry);
    if (offset !== 0) return Number.NaN;
    total = addDecimals(total, scaled(Number(number), factor));
  }
  return sign * total;
}

/** The unit names in `units`, longest first. */
function unitNames(units: Readonly<UnitTable>): [string, UnitEntry][] {
  return Object.entries(units).filter(([n]) => n !== '').sort(([a], [b]) => b.length - a.length);
}

/** The longest unit name `text` ends with at `end`, in any case; of names that long, one in its exact case first. */
function unitEndingAt(text: string, end: number, named: readonly [string, UnitEntry][]): [string, UnitEntry] | undefined {
  let folded: [string, UnitEntry] | undefined;
  for (const entry of named) {
    const [n] = entry;
    if (folded !== undefined && n.length < folded[0].length) break;
    if (text.endsWith(n, end)) return entry;
    if (folded === undefined && n.length <= end && text.slice(end - n.length, end).toLowerCase() === n.toLowerCase()) folded = entry;
  }
  return folded;
}
