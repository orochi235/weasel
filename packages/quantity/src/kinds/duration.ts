import { spokenSign, type DisplayKind, type Part } from '../kind';
import type { Unit } from '../units';
import { speakUnit } from './measure';
import { msPer, secondsPer, timeUnitMs, timeUnitNames } from './time';
import { catalogUnit, unitTexts } from '../catalog';
import { decimalOf, escapeClass, finiteOrNaN, latinDigits, MINUS_SIGN, parseNumberIn } from '../number';

/**
 * A span of time, the value in seconds, or in the time unit it is tagged with (`ms`, `min`, `h`). `clock` shows `1:02:03` or `4:05.5`;
 * `units` shows `2h 5m 3s`. Spoken `2 hours, 5 minutes, 3 seconds`. Typed text
 * reads in either form.
 */
export type DurationDisplay = {
  kind: 'duration';
  /** Default `'clock'`. */
  style?: 'clock' | 'units';
  /** Decimals on the seconds. Default 0. */
  places?: number;
};

/** A {@link DurationDisplay}. */
export function duration(options: Omit<DurationDisplay, 'kind'> = {}): DurationDisplay {
  return { kind: 'duration', ...options };
}

interface Clock {
  negative: boolean;
  h: bigint;
  m: bigint;
  s: bigint;
  /** The seconds' fraction, `places` digits. */
  fraction: string;
}

/** `n`'s shortest decimal form as digits and a power of ten, unsigned: 1.025 is `[1025n, -3]`. */
function decimalDigits(n: number): [bigint, number] {
  const [mantissa, exponent = '0'] = String(Math.abs(n)).split('e');
  const [whole, fraction = ''] = mantissa!.split('.');
  return [BigInt(whole! + fraction), Number(exponent) - fraction.length];
}

/**
 * A duration tagged in `unit` as hours, minutes, whole seconds, and `places` digits of fraction, rounded a half away
 * from zero at `places`. Scaled and split in decimal: 1.025 min is 61.5 s, and 60.1 s leaves 0.1 s, at any `places`.
 */
function clockOf(tagged: number, unit: Unit | undefined, places: number): Clock {
  const [digits, power] = decimalDigits(tagged);
  const ms = digits * BigInt(msPer(unit));
  // The duration is `ms * 10 ** shift` counted in steps of 10 ** -places seconds.
  const shift = power - 3 + places;
  let steps: bigint;
  if (shift >= 0) steps = ms * 10n ** BigInt(shift);
  else {
    const step = 10n ** BigInt(-shift);
    steps = ms / step + (2n * (ms % step) >= step ? 1n : 0n);
  }
  const one = 10n ** BigInt(places);
  const whole = steps / one;
  const fraction = places > 0 ? String(steps % one).padStart(places, '0') : '';
  return { negative: tagged < 0 && steps > 0n, h: whole / 3600n, m: (whole % 3600n) / 60n, s: whole % 60n, fraction };
}

const secondsText = (c: Clock): string => (c.fraction === '' ? String(c.s) : `${c.s}.${c.fraction}`);
const hasSeconds = (c: Clock): boolean => c.s > 0n || /[1-9]/.test(c.fraction);

function signedSeconds(sign: string, h: string | undefined, m: string | undefined, s: string): number {
  const total = Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s);
  return finiteOrNaN(sign === '-' || sign === '−' ? -total : total);
}

/** The built-in `duration` kind, to spread into a `registerDisplayKind` replacement. */
export const durationKind: DisplayKind<DurationDisplay> = {
  kind: 'duration',
  untaggedUnit: 's',
  format: (tagged, d, ctx) => {
    if (!Number.isFinite(tagged)) return [{ type: 'number', value: String(tagged) }];
    const c = clockOf(tagged, ctx.unit, d.places ?? 0);
    const { h, m } = c;
    const sec = secondsText(c);
    const parts: Part[] = c.negative ? [{ type: 'sign', value: '−' }] : [];
    if (d.style === 'units') {
      const terms: Part[][] = [];
      if (h > 0n) terms.push([{ type: 'hours', value: String(h) }, { type: 'unit', value: 'h' }]);
      if (m > 0n) terms.push([{ type: 'minutes', value: String(m) }, { type: 'unit', value: 'm' }]);
      if (hasSeconds(c) || terms.length === 0) terms.push([{ type: 'seconds', value: sec }, { type: 'unit', value: 's' }]);
      terms.forEach((t, i) => parts.push(...(i > 0 ? [{ type: 'literal', value: ' ' }] : []), ...t));
      return parts;
    }
    const pad = (n: string) => (n.split('.')[0]!.length < 2 ? `0${n}` : n);
    if (h > 0n) {
      parts.push(
        { type: 'hours', value: String(h) },
        { type: 'literal', value: ':' },
        { type: 'minutes', value: pad(String(m)) },
      );
    } else {
      parts.push({ type: 'minutes', value: String(m) });
    }
    parts.push({ type: 'literal', value: ':' }, { type: 'seconds', value: pad(sec) });
    return parts;
  },
  speak: (tagged, d, ctx) => {
    if (!Number.isFinite(tagged)) return String(tagged);
    const c = clockOf(tagged, ctx.unit, d.places ?? 0);
    const terms: string[] = [];
    const term = (n: string, name: string) => speakUnit(Number(n), name, ctx.locale, { places: 20 });
    if (c.h > 0n) terms.push(term(String(c.h), 'h'));
    if (c.m > 0n) terms.push(term(String(c.m), 'min'));
    if (hasSeconds(c) || terms.length === 0) terms.push(term(secondsText(c), 's'));
    return spokenSign(`${c.negative ? MINUS_SIGN : ''}${terms.join(', ')}`, ctx.locale);
  },
  parse: (text, _d, ctx) => secondsTyped(text, ctx.locale) / secondsPer(ctx.unit),
};

/** Typed text as seconds, in either of a duration's forms or as a number with a time unit. */
function secondsTyped(text: string, locale: string): number {
  const d = escapeClass(decimalOf(locale));
  // Matched on trimmed text: a `\s*` either side of an optional sign backtracks in time quadratic in a run of spaces.
  const clock = new RegExp(String.raw`^([-−+]?)\s*(?:(\d+):)?(\d+):(\d+)(?:[.${d}](\d+))?$`);
  const latin = latinDigits(text, locale).trim();
  const m = clock.exec(latin);
  if (m) return signedSeconds(m[1]!, m[2], m[3], `${m[4]}.${m[5] ?? 0}`);
  return unitsSeconds(latin, locale);
}

/** A unit a duration may be typed in, and its milliseconds. */
type DurationTerm = readonly [name: string, ms: number];

/**
 * Every unit text a duration reads, longest first: each time unit under every spelling the catalog finds it by, and
 * `m`, duration's own shorthand for a minute. A name the catalog gives to a unit that is not a time, as it gives `m`
 * to the meter, is never expanded.
 */
function durationTerms(): DurationTerm[] {
  const terms = new Map<string, number>();
  for (const name of timeUnitNames()) {
    const ms = timeUnitMs(name)!;
    const u = catalogUnit(name);
    const texts = u !== undefined && timeUnitMs(u.name) === ms ? unitTexts(name) : [name];
    for (const t of texts) if (!terms.has(t)) terms.set(t, ms);
  }
  if (!terms.has('m')) terms.set('m', 60_000);
  return [...terms].sort(([a], [b]) => b.length - a.length);
}

const isLetter = (c: string | undefined): boolean => c !== undefined && /\p{L}/u.test(c);

/** The longest term `text` names at `at`, in any case, with no letter after it. */
function termAt(text: string, at: number, terms: readonly DurationTerm[]): DurationTerm | undefined {
  for (const term of terms) {
    const end = at + term[0].length;
    if (end <= text.length && !isLetter(text[end]) && text.slice(at, end).toLowerCase() === term[0].toLowerCase()) return term;
  }
  return undefined;
}

/**
 * `2h 5m 3s` as seconds: one leading sign over every term, each an unsigned number and a time unit, summed in decimal.
 * A term's number takes a decimal in `.` or the locale's mark, so `0.005s` is never five seconds. Text with no unit
 * is a number of seconds.
 */
function unitsSeconds(text: string, locale: string): number {
  const sign = /^[-−+]/.exec(text)?.[0] ?? '';
  const body = text.slice(sign.length);
  const terms = durationTerms();
  const read: [number, number][] = [];
  let start = 0;
  for (let at = 0; at < body.length; at++) {
    const c = body[at]!;
    const term = /\s/.test(c) || isDigitLike(c) ? undefined : termAt(body, at, terms);
    if (term === undefined) continue;
    read.push([termNumber(body.slice(start, at), locale), term[1]]);
    at += term[0].length - 1;
    start = at + 1;
  }
  if (read.length === 0) return parseNumberIn(text, undefined, locale);
  if (body.slice(start).trim() !== '') return Number.NaN;
  const seconds = decimalSum(read);
  return sign === '-' || sign === MINUS_SIGN ? -seconds : seconds;
}

const isDigitLike = (c: string): boolean => (c >= '0' && c <= '9') || c === '.' || c === ',';

/** One term's unsigned number: a decimal in either mark, else a number as `locale` writes one; NaN when signed or empty. */
function termNumber(text: string, locale: string): number {
  const t = text.trim();
  if (t === '' || /^[-−+]/.test(t)) return Number.NaN;
  const decimal = new RegExp(String.raw`^(\d*)[.${escapeClass(decimalOf(locale))}](\d+)$`).exec(t);
  return decimal ? Number(`${decimal[1] || 0}.${decimal[2]}`) : parseNumberIn(t, undefined, locale);
}

/** The sum of each number times its milliseconds, in seconds, added in decimal and rounded once. */
function decimalSum(terms: readonly [number, number][]): number {
  let total = 0n;
  let power = 0;
  for (const [n, ms] of terms) {
    if (!Number.isFinite(n)) return Number.NaN;
    const [digits, p] = decimalDigits(n);
    if (p < power) {
      total *= 10n ** BigInt(power - p);
      power = p;
    }
    total += digits * BigInt(ms) * 10n ** BigInt(p - power);
  }
  return finiteOrNaN(Number(`${total}e${power - 3}`));
}
