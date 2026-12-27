import { spokenSign, type DisplayKind, type Part } from '../kind';
import type { Unit } from '../units';
import { speakAs } from './measure';
import { decimalDigits } from '../places';
import { msPer, timeUnitMs, timeUnitNames } from './time';
import { catalogUnit, unitNamed, unitTexts } from '../catalog';
import { decimalOf, escapeClass, finiteOrNaN, latinDigits, longestNamed, MINUS_SIGN, parseNumberIn } from '../number';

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
    const term = (n: string, name: string) => speakAs(Number(n), unitNamed(name), name, ctx.locale, { places: 20 });
    if (c.h > 0n) terms.push(term(String(c.h), 'hour'));
    if (c.m > 0n) terms.push(term(String(c.m), 'minute'));
    if (hasSeconds(c) || terms.length === 0) terms.push(term(secondsText(c), 'second'));
    return spokenSign(`${c.negative ? MINUS_SIGN : ''}${terms.join(', ')}`, ctx.locale);
  },
  parse: (text, _d, ctx) => {
    const typed = typedDuration(text, ctx.locale);
    return typed === undefined ? Number.NaN : (typed.negative ? -1 : 1) * decimalSum(typed.terms, msPer(ctx.unit));
  },
};

/** A duration as typed: unsigned numbers, each beside the milliseconds in its unit, and one sign over them all. */
interface TypedDuration {
  negative: boolean;
  terms: readonly (readonly [n: number, ms: number])[];
}

const isMinus = (sign: string): boolean => sign === '-' || sign === MINUS_SIGN;

/** Typed text in either of a duration's forms or as a number with a time unit; undefined where it is none of them. */
function typedDuration(text: string, locale: string): TypedDuration | undefined {
  const d = escapeClass(decimalOf(locale));
  // Matched on trimmed text: a `\s*` either side of an optional sign backtracks in time quadratic in a run of spaces.
  const clock = new RegExp(String.raw`^([-−+]?)\s*(?:(\d+):)?(\d+):(\d+)(?:[.${d}](\d+))?$`);
  const latin = latinDigits(text, locale).trim();
  const m = clock.exec(latin);
  if (!m) return typedInUnits(latin, locale);
  const seconds = Number(`${m[4]}.${m[5] ?? 0}`);
  return { negative: isMinus(m[1]!), terms: [[Number(m[2] ?? 0), 3_600_000], [Number(m[3]), 60_000], [seconds, 1000]] };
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

/** The longest term `text` names at `at` with no letter after it, as {@link longestNamed} picks it. */
const termAt = (text: string, at: number, terms: readonly DurationTerm[]): DurationTerm | undefined =>
  longestNamed(terms, (length) => {
    const end = at + length;
    return end <= text.length && !isLetter(text[end]) ? text.slice(at, end) : undefined;
  });

/**
 * `2h 5m 3s`: one leading sign over every term, each an unsigned number and a time unit.
 * A term's number takes a decimal in `.` or the locale's mark, so `0.005s` is never five seconds. Text with no unit
 * is a number of seconds.
 */
function typedInUnits(text: string, locale: string): TypedDuration | undefined {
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
  if (read.length === 0) {
    const seconds = parseNumberIn(text, undefined, locale);
    return { negative: seconds < 0 || Object.is(seconds, -0), terms: [[Math.abs(seconds), 1000]] };
  }
  return body.slice(start).trim() === '' ? { negative: isMinus(sign), terms: read } : undefined;
}

const isDigitLike = (c: string): boolean => (c >= '0' && c <= '9') || c === '.' || c === ',';

/** One term's unsigned number: a decimal in either mark, else a number as `locale` writes one; NaN when signed or empty. */
function termNumber(text: string, locale: string): number {
  const t = text.trim();
  if (t === '' || /^[-−+]/.test(t)) return Number.NaN;
  const decimal = new RegExp(String.raw`^(\d*)[.${escapeClass(decimalOf(locale))}](\d+)$`).exec(t);
  return decimal ? Number(`${decimal[1] || 0}.${decimal[2]}`) : parseNumberIn(t, undefined, locale);
}

/** Digits a quotient keeps past its dividend's: with `per` under nine digits, more than the 17 a double holds. */
const QUOTIENT_DIGITS = 30;

/** The sum of each number times its milliseconds, counted in units of `per` milliseconds: added and divided in
 *  decimal, so it is rounded once. NaN where a number is not finite, or the sum is past a double. */
function decimalSum(terms: TypedDuration['terms'], per: number): number {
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
  const quotient = (total * 10n ** BigInt(QUOTIENT_DIGITS)) / BigInt(per);
  return finiteOrNaN(Number(`${quotient}e${power - QUOTIENT_DIGITS}`));
}
