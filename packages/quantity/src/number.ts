import { getOwn } from '@weasel-js/registry';
import { addDecimals, entryScale, scaledBy, withSpellings, type UnitEntry, type UnitTable } from './units';
import { roundToPlaces } from './places';
import { remembered } from './memo';
import { MINUS_SIGN, signed } from './sign';

export { MINUS_SIGN, signed };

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
const magnitudeOf = (suffix: string): number | undefined => getOwn(EXPONENTS, suffix.toLowerCase());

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
  expandUnits = true,
): number {
  if (units !== undefined && expandUnits) units = withSpellings(units);
  const native = withoutBidiMarks(text);
  const digits = shapeOf(locale).digits;
  if (format !== undefined) {
    const n = readNumber(native, units, shapeOf(locale, format), digits);
    if (!Number.isNaN(n)) return n;
  }
  const n = readNumber(native, units, shapeOf(locale), digits);
  return Number.isNaN(n) && locale !== 'en-US' ? readNumber(native, units, shapeOf('en-US'), digits) : n;
}

/** `n`, or NaN when it is infinite: an infinity reads only from a word for it, never from digits. */
export const finiteOrNaN = (n: number): number => (Number.isFinite(n) ? n : Number.NaN);

/**
 * Read the units as typed and normalize only the numeric spans before reading them in `shape`'s form.
 */
function readNumber(text: string, units: Readonly<UnitTable> | undefined, shape: NumberShape, digits: NumberShape['digits']): number {
  const read = (numeric: string) => numberIn(normalizeDigits(numeric, digits), shape);
  if (units) {
    const trimmed = text.trim();
    const named = unitNames(units);
    const unit = unitEndingAt(trimmed, trimmed.length, named);
    if (unit !== undefined) {
      const terms = compoundTermsOf(trimmed, named, shape, digits, read);
      if (terms !== undefined && terms.length > 1) return finiteOrNaN(compoundValue(terms, trimmed));
      const [name, entry] = unit;
      const { factor, offset } = entryScale(entry);
      return finiteOrNaN(addDecimals(scaledBy(read(trimmed.slice(0, -name.length)), factor), offset));
    }
  }
  return read(text);
}

/**
 * One typed number in `shape`'s form: an optional sign, a mantissa grouped only in its integer part, an optional
 * exponent of plain ungrouped digits, and an optional magnitude suffix.
 */
function numberIn(text: string, shape: NumberShape): number {
  let t = hyphenated(text.trim());
  const magnitude = magnitudeOf(t.slice(-1));
  if (magnitude !== undefined) t = t.slice(0, -1).trimEnd();
  const sign = t[0] === '-' || t[0] === '+' ? t[0] : '';
  t = t.slice(sign.length);
  const e = Math.max(t.lastIndexOf('e'), t.lastIndexOf('E'));
  const power = e < 0 ? '' : t.slice(e + 1);
  if (e >= 0 && !EXPONENT_DIGITS.test(power)) return Number.NaN;
  const mantissa = e < 0 ? t : t.slice(0, e);
  if (!shape.whole.test(mantissa) || !/\d/.test(mantissa)) return Number.NaN;
  const plain = `${sign}${mantissa.replace(shape.group, '').replace(shape.decimal, '.')}${e < 0 ? '' : `e${power}`}`;
  // `Number` alone also reads `0x10`, `0b11`, and `1e400`, none of which is a typed amount.
  if (!DECIMAL_NUMBER.test(plain)) return Number.NaN;
  // Scaled through the exponent rather than by multiplying: 1.1 * 1000 is 1100.0000000000002.
  const [m, p = '0'] = plain.toLowerCase().split('e');
  return finiteOrNaN(Number(magnitude === undefined ? plain : `${m}e${Number(p) + magnitude}`));
}

const EXPONENT_DIGITS = /^[-+]?\d+$/;

interface NumberShape {
  /** Whether a mantissa, a number without its sign or exponent, is in the locale's form. */
  whole: RegExp;
  group: RegExp;
  /** Whether one character is a group separator. */
  isGroup: RegExp;
  decimal: string;
  /** Digits in the last group, and in each group before it (`12,34,567` in `en-IN` is 3 and 2). */
  primary: number;
  secondary: number;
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
    whole: new RegExp(String.raw`^(?:${integer})(?:[${d}]\d*)?$`),
    group: new RegExp(`[${g}]`, 'g'),
    isGroup: new RegExp(`^[${g}]$`),
    decimal,
    primary,
    secondary,
    digits,
  };
}

export const escapeClass = (c: string) => c.replace(/[\\\]^-]/g, '\\$&');

/**
 * `text` with `locale`'s own digits written `0`–`9` and the bidi marks `Intl`
 * puts around a sign (`؜-` in `ar-EG`) dropped.
 */
export function latinDigits(text: string, locale: string): string {
  return normalizeDigits(withoutBidiMarks(text), shapeOf(locale).digits);
}

function normalizeDigits(text: string, digits: NumberShape['digits']): string {
  return digits ? text.replace(digits.pattern, (c) => digits.latin.get(c)!) : text;
}

const BIDI_MARKS = /[\u061c\u200e\u200f]/g;

/** `text` without the bidi marks `Intl` puts around a sign (`؜-` in `ar-EG`). */
export const withoutBidiMarks = (text: string): string => text.replace(BIDI_MARKS, '');

/** The mark `locale` writes before a fraction: `.` in `en-US`, `,` in `de-DE`. */
export const decimalOf = (locale: string): string => shapeOf(locale).decimal;

/** Suffixes a person may type, each mapped to its conversion into the shown unit. */
export type { UnitTable };



/** One `<number><unit>` term of a compound value: its unsigned number, and its unit. */
interface Term {
  value: number;
  unit: [string, UnitEntry];
}

/**
 * The terms of `text`, in reading order, when every unit name in it closes a
 * `<number><unit>` term — which is what tells `5ft 3in` from a malformed
 * `5ft 3`. Undefined when the text is not a run of whole terms.
 *
 * Each term takes the longest number ending before its unit, unless the text left before that number neither is
 * empty nor ends in a unit name: then it takes the longest shorter number that leaves such text, giving digits back
 * to the unit before it, so `2m23cm2` with `m2` and `cm2` is 2 m2 and 3 cm2.
 */
function compoundTermsOf(
  text: string, named: readonly [string, UnitEntry][], shape: NumberShape,
  digits: NumberShape['digits'], read: (numeric: string) => number,
): Term[] | undefined {
  const terms: Term[] = [];
  // Walked as an index from the end, without slicing or a regex, so it runs in time linear in the text.
  let end = blankBefore(text, text.length);
  while (end > 0) {
    const unit = unitEndingAt(text, end, named);
    if (unit === undefined) return undefined;
    const numberEnd = blankBefore(text, end - unit[0].length);
    const start = numberStartsEndingAt(text, numberEnd, shape, digits).find((s) => {
      const before = blankBefore(text, s);
      return before === 0 || leadingSign(text, before) || unitEndingAt(text, before, named) !== undefined;
    });
    if (start === undefined) return undefined;
    terms.push({ value: read(text.slice(start, numberEnd)), unit });
    end = blankBefore(text, start);
    // A sign leads the whole value, so it ends the walk rather than a term.
    if (leadingSign(text, end)) end = 0;
  }
  return terms.length === 0 ? undefined : terms.reverse();
}

const leadingSign = (text: string, end: number): boolean =>
  end === 1 && (text[0] === '-' || text[0] === '+' || text[0] === MINUS_SIGN);

/** Where the run of whitespace ending at `end` starts. */
function blankBefore(text: string, end: number): number {
  while (end > 0 && /\s/.test(text[end - 1]!)) end--;
  return end;
}

/** Where each digit in the run ending at `end` starts, nearest first. */
function digitsBefore(text: string, end: number, digits: NumberShape['digits']): number[] {
  const starts: number[] = [];
  for (let at = end; at > 0;) {
    const last = text.charCodeAt(at - 1);
    const width = last >= 0xdc00 && last <= 0xdfff && at >= 2 ? 2 : 1;
    const char = text.slice(at - width, at);
    if (!(last >= 48 && last <= 57) && !digits?.latin.has(char)) break;
    at -= width;
    starts.push(at);
  }
  return starts;
}

/** Where an unsigned number of the same form as {@link numberIn} can start, longest first. */
function numberStartsEndingAt(text: string, end: number, shape: NumberShape, native: NumberShape['digits']): number[] {
  const plain = exponentStartsEndingAt(text, end, shape, native);
  if (magnitudeOf(text.charAt(end - 1)) === undefined) return plain;
  return [...exponentStartsEndingAt(text, blankBefore(text, end - 1), shape, native), ...plain];
}

function exponentStartsEndingAt(text: string, end: number, shape: NumberShape, native: NumberShape['digits']): number[] {
  const digits = digitsBefore(text, end, native);
  let mark = digits.at(-1) ?? end;
  if (mark < end && (text[mark - 1] === '-' || text[mark - 1] === '+' || text[mark - 1] === MINUS_SIGN)) mark--;
  const exponent = mark < end && (text[mark - 1] === 'e' || text[mark - 1] === 'E');
  return [...(exponent ? mantissaStartsEndingAt(text, mark - 1, shape, native) : []), ...mantissaStartsEndingAt(text, end, shape, native)];
}

/** Every place a mantissa ending at `end` can start: an integer part, a decimal, and a fraction. */
function mantissaStartsEndingAt(text: string, end: number, shape: NumberShape, native: NumberShape['digits']): number[] {
  const digits = digitsBefore(text, end, native);
  const fraction = digits.at(-1) ?? end;
  if (text[fraction - 1] !== shape.decimal) return integerStartsEndingAt(text, digits, shape, native);
  const point = fraction - 1;
  return [...integerStartsEndingAt(text, digitsBefore(text, point, native), shape, native),
    ...(digits.length > 0 ? [point] : []), ...digits.reverse()];
}

/** Every place an integer can start, longest first: grouped in the locale's sizes, or plain digits. */
function integerStartsEndingAt(text: string, digits: number[], shape: NumberShape, native: NumberShape['digits']): number[] {
  let groupEnd = digits.at(-1);
  const grouped: number[] = [];
  if (groupEnd !== undefined && digits.length === shape.primary) {
    while (shape.isGroup.test(text[groupEnd - 1] ?? '')) {
      const group = digitsBefore(text, groupEnd - 1, native);
      for (const start of group.slice(0, shape.secondary)) grouped.push(start);
      if (group.length !== shape.secondary) break;
      groupEnd = group.at(-1)!;
    }
  }
  return [...grouped.reverse(), ...digits.reverse()];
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
  for (const { value, unit: [, entry] } of terms) {
    const { factor, offset } = entryScale(entry);
    if (offset !== 0) return Number.NaN;
    total = addDecimals(total, scaledBy(value, factor));
  }
  return sign * total;
}

/** The unit names in `units`, longest first. */
function unitNames(units: Readonly<UnitTable>): [string, UnitEntry][] {
  return Object.entries(units).filter(([n]) => n !== '').sort(([a], [b]) => b.length - a.length);
}

/** The longest unit name `text` ends with at `end`, as {@link longestNamed} picks it. */
const unitEndingAt = (text: string, end: number, named: readonly [string, UnitEntry][]): [string, UnitEntry] | undefined =>
  longestNamed(named, (length) => (length <= end ? text.slice(end - length, end) : undefined));

/**
 * The first of `named`, sorted longest name first, whose name is the run `runOf` gives for its length: the longest in
 * any case, and among names that long, one in its exact case first. `runOf` answers undefined where no name that long fits.
 */
export function longestNamed<T extends readonly [name: string, ...rest: unknown[]]>(
  named: readonly T[],
  runOf: (length: number) => string | undefined,
): T | undefined {
  let folded: T | undefined;
  let length = -1;
  let run: string | undefined;
  let lower: string | undefined;
  for (const entry of named) {
    const [name] = entry;
    if (name.length !== length) {
      if (folded !== undefined) break;
      length = name.length;
      run = runOf(length);
      lower = run?.toLowerCase();
    }
    if (run === undefined) continue;
    if (run === name) return entry;
    if (folded === undefined && lower === name.toLowerCase()) folded = entry;
  }
  return folded;
}
