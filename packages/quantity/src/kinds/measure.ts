import { intlParts, numberPart, plural, spokenSign, textOf, type DisplayKind, type Part } from '../kind';
import { catalogUnit, unitSymbol } from '../catalog';
import { roundToPlaces } from '../places';
import { remembered } from '../memo';
import { secondsPer } from './time';
import { decimalOf, escapeClass, finiteOrNaN, latinDigits, MINUS_SIGN, parseNumberIn, type UnitTable } from '../number';

/**
 * `value` in the unit `name` read aloud: through `Intl` where the catalog gives
 * the unit an `Intl` name and no `spoken` names override it, else the number
 * and the unit's singular or plural name, else its symbol.
 */
export function speakUnit(
  value: number,
  name: string | undefined,
  locale: string,
  options: { places?: number; grouping?: boolean; spoken?: readonly [string, string] } = {},
): string {
  const { places = 2, grouping = false, spoken } = options;
  const u = name === undefined ? undefined : catalogUnit(name);
  if (u?.intl !== undefined && spoken === undefined) {
    return spokenSign(
      textOf(intlParts(value, locale, { style: 'unit', unit: u.intl, unitDisplay: 'long', maximumFractionDigits: places, useGrouping: grouping })),
      locale,
    );
  }
  const number = numberPart(value, locale, { maximumFractionDigits: places, useGrouping: grouping }).value;
  const names = spoken ?? u?.spoken;
  const word = names ? plural(Math.abs(parseNumberIn(number, undefined, locale)), locale, names[0], names[1]) : name;
  return spokenSign(word ? `${number} ${word}` : number, locale);
}

/**
 * A number with its unit: `12mm`, spoken `12 millimeters`. The unit is the
 * display's, else the one the value is tagged with, and is written as the
 * unit catalog writes it: `deg` shows `°`, and `compact` asks for a unit's
 * short form, `″` for `in`. A unit whose symbol attaches is never spaced.
 * `accepts` is what a person may type, each unit mapped to its conversion
 * into the shown one; compound text such as `5ft 3in` reads when every
 * term's unit is accepted, under any spelling the catalog knows.
 */
export type UnitDisplay = {
  kind: 'unit';
  unit?: string;
  /** Most decimals, trailing zeros dropped. Default 2. */
  places?: number;
  /** A space between number and a unit that does not attach. Default false. */
  space?: boolean;
  /** The unit's compact form, where it has one. Default false. */
  compact?: boolean;
  accepts?: UnitTable;
  /** Singular and plural names, in place of the catalog's. */
  spoken?: readonly [string, string];
};

/** A {@link UnitDisplay} in `name`. With no name, the unit comes from the value's tag. */
export function unit(name?: string, options: Omit<UnitDisplay, 'kind' | 'unit'> = {}): UnitDisplay {
  return name === undefined ? { kind: 'unit', ...options } : { kind: 'unit', unit: name, ...options };
}

/** The built-in `unit` kind, to spread into a `registerDisplayKind` replacement. */
export const unitKind: DisplayKind<UnitDisplay> = {
  kind: 'unit',
  format: (value, d, ctx) => {
    const parts: Part[] = [numberPart(value, ctx.locale, { maximumFractionDigits: d.places ?? 2, useGrouping: false })];
    const name = d.unit ?? ctx.unit;
    if (name) {
      const shown = unitSymbol(name, { compact: d.compact });
      if (d.space && !shown.attaches) parts.push({ type: 'literal', value: ' ' });
      parts.push({ type: 'unit', value: shown.text });
    }
    return parts;
  },
  speak: (value, d, ctx) => speakUnit(value, d.unit ?? ctx.unit, ctx.locale, { places: d.places, spoken: d.spoken }),
  parse: (text, d, ctx) => {
    const name = d.unit ?? ctx.unit;
    return parseNumberIn(text, name ? { [name]: 1, ...d.accepts } : d.accepts, ctx.locale);
  },
};

/** Money in an ISO 4217 currency: `$12.50`, spoken `12.50 US dollars`. */
export type CurrencyDisplay = {
  kind: 'currency';
  currency: string;
  /** Fixed decimals. Defaults to the currency's own (2 for USD, 0 for JPY). */
  places?: number;
};

/** A {@link CurrencyDisplay} in the ISO 4217 currency `code`. */
export function currency(code: string, options: Omit<CurrencyDisplay, 'kind' | 'currency'> = {}): CurrencyDisplay {
  return { kind: 'currency', currency: code, ...options };
}

function currencyOptions(d: CurrencyDisplay): Intl.NumberFormatOptions {
  const options: Intl.NumberFormatOptions = { style: 'currency', currency: d.currency };
  if (d.places !== undefined) {
    options.minimumFractionDigits = d.places;
    options.maximumFractionDigits = d.places;
  }
  return options;
}

/** A mark a currency amount may carry, and whether it matches in any case: the ISO code does, a symbol does not. */
interface CurrencyMarker {
  text: string;
  anyCase: boolean;
}

const markerSets = new Map<string, readonly CurrencyMarker[]>();

/** What may mark an amount in `code`: its ISO code and its symbol in `locale` and in en-US, longest first. */
function currencyMarkers(code: string, locale: string): readonly CurrencyMarker[] {
  return remembered(markerSets, `${locale} ${code}`, () => {
    const iso = code.toUpperCase();
    const markers: CurrencyMarker[] = [{ text: iso, anyCase: true }];
    for (const tag of [locale, 'en-US']) {
      const parts = new Intl.NumberFormat(tag, { style: 'currency', currency: code }).formatToParts(1);
      const symbol = latinDigits(parts.find((part) => part.type === 'currency')?.value ?? '', locale).trim();
      if (symbol !== '' && !markers.some((m) => m.text === symbol)) markers.push({ text: symbol, anyCase: false });
    }
    // Longest first, so `A$` is matched whole before its `$` is.
    return markers.sort((a, b) => b.text.length - a.text.length);
  });
}

const marks = (text: string, at: number, m: CurrencyMarker): boolean => {
  if (at < 0) return false;
  const piece = text.slice(at, at + m.text.length);
  return piece.length === m.text.length && (m.anyCase ? piece.toUpperCase() === m.text : piece === m.text);
};

function parseCurrency(text: string, d: CurrencyDisplay, locale: string): number {
  const amount = latinDigits(text, locale).trim();
  const read = (number: string) => parseNumberIn(number, undefined, locale, currencyOptions(d));
  const sign = /^[+−-]/u.exec(amount)?.[0] ?? '';
  const unsigned = amount.slice(sign.length).trimStart();
  for (const marker of currencyMarkers(d.currency, locale)) {
    if (marks(unsigned, 0, marker)) {
      const number = unsigned.slice(marker.text.length).trimStart();
      if (sign && /^[+−-]/u.test(number)) return Number.NaN;
      return read(sign + number);
    }
    if (marks(amount, amount.length - marker.text.length, marker)) return read(amount.slice(0, -marker.text.length));
  }
  return read(amount);
}

/** The built-in `currency` kind, to spread into a `registerDisplayKind` replacement. */
export const currencyKind: DisplayKind<CurrencyDisplay> = {
  kind: 'currency',
  format: (value, d, ctx) => intlParts(value, ctx.locale, currencyOptions(d)),
  speak: (value, d, ctx) =>
    spokenSign(textOf(intlParts(value, ctx.locale, { ...currencyOptions(d), currencyDisplay: 'name' })), ctx.locale),
  parse: (text, d, ctx) => parseCurrency(text, d, ctx.locale),
};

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

/** Hours, minutes and seconds of `value` after rounding to `places`. */
function hms(value: number, places: number) {
  const total = roundToPlaces(Math.abs(value), places);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total - h * 3600) / 60);
  const s = roundToPlaces(total - h * 3600 - m * 60, places);
  return { negative: value < 0 && total > 0, h, m, s };
}

function signedSeconds(sign: string, h: string | undefined, m: string | undefined, s: string): number {
  const total = Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s);
  return finiteOrNaN(sign === '-' || sign === '−' ? -total : total);
}

const DURATION_UNITS: UnitTable = { h: 3600, m: 60, min: 60, s: 1, ms: 0.001 };

/** The built-in `duration` kind, to spread into a `registerDisplayKind` replacement. */
export const durationKind: DisplayKind<DurationDisplay> = {
  kind: 'duration',
  format: (tagged, d, ctx) => {
    const value = tagged * secondsPer(ctx.unit);
    if (!Number.isFinite(value)) return [{ type: 'number', value: String(value) }];
    const places = d.places ?? 0;
    const { negative, h, m, s } = hms(value, places);
    const sec = s.toFixed(places);
    const parts: Part[] = negative ? [{ type: 'sign', value: '−' }] : [];
    if (d.style === 'units') {
      const terms: Part[][] = [];
      if (h > 0) terms.push([{ type: 'hours', value: String(h) }, { type: 'unit', value: 'h' }]);
      if (m > 0) terms.push([{ type: 'minutes', value: String(m) }, { type: 'unit', value: 'm' }]);
      if (s > 0 || terms.length === 0) terms.push([{ type: 'seconds', value: sec }, { type: 'unit', value: 's' }]);
      terms.forEach((t, i) => parts.push(...(i > 0 ? [{ type: 'literal', value: ' ' }] : []), ...t));
      return parts;
    }
    const pad = (n: string) => (n.split('.')[0]!.length < 2 ? `0${n}` : n);
    if (h > 0) {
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
    const value = tagged * secondsPer(ctx.unit);
    if (!Number.isFinite(value)) return String(value);
    const { negative, h, m, s } = hms(value, d.places ?? 0);
    const terms: string[] = [];
    const term = (n: number, name: string) => speakUnit(n, name, ctx.locale, { places: 20 });
    if (h > 0) terms.push(term(h, 'h'));
    if (m > 0) terms.push(term(m, 'min'));
    if (s > 0 || terms.length === 0) terms.push(term(s, 's'));
    return spokenSign(`${negative ? MINUS_SIGN : ''}${terms.join(', ')}`, ctx.locale);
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
  // The units form's seconds carry a decimal in either mark, as the clock's do: `0.010s` is never ten seconds.
  const units = new RegExp(String.raw`^([-−+]?)\s*(?:(\d+)\s*h\s*)?(?:(\d+)\s*m\s*)?(\d+)[.${d}](\d+)\s*s$`, 'i').exec(latin);
  if (units) return signedSeconds(units[1]!, units[2], units[3], `${units[4]}.${units[5]}`);
  return parseNumberIn(text, DURATION_UNITS, locale);
}

const DECIMAL_BYTES = ['B', 'kB', 'MB', 'GB', 'TB', 'PB'] as const;
const BINARY_BYTES = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'] as const;

/** A byte count in the largest unit that keeps it at or above 1: `1.2 MB`,
 *  spoken `1.2 megabytes`. `base: 1024` uses `KiB`, `MiB`, … */
export type BytesDisplay = {
  kind: 'bytes';
  /** Default 1000. */
  base?: 1000 | 1024;
  /** Most decimals. Default 1, and whole bytes below a kilobyte. */
  places?: number;
};

/** A {@link BytesDisplay}. */
export function bytes(options: Omit<BytesDisplay, 'kind'> = {}): BytesDisplay {
  return { kind: 'bytes', ...options };
}

function byteScale(d: BytesDisplay, value: number): { scaled: number; step: number; places: number } {
  const base = d.base ?? 1000;
  const last = DECIMAL_BYTES.length - 1;
  const placesAt = (step: number): number => d.places ?? (step === 0 ? 0 : 1);
  let step = 0;
  let scaled = value;
  while (Math.abs(scaled) >= base && step < last) {
    scaled /= base;
    step++;
  }
  // 999,999 B is 999.999 kB, which shows as 1,000 kB: a megabyte.
  if (step < last && Math.abs(roundToPlaces(scaled, placesAt(step))) >= base) {
    scaled /= base;
    step++;
  }
  return { scaled, step, places: placesAt(step) };
}

const BYTE_UNITS: UnitTable = Object.fromEntries([
  ...DECIMAL_BYTES.map((u, i) => [u, 1000 ** i] as const),
  ['KB', 1000],
  ...BINARY_BYTES.slice(1).map((u, i) => [u, 1024 ** (i + 1)] as const),
]);

/** The built-in `bytes` kind, to spread into a `registerDisplayKind` replacement. */
export const bytesKind: DisplayKind<BytesDisplay> = {
  kind: 'bytes',
  format: (value, d, ctx) => {
    const { scaled, step, places } = byteScale(d, value);
    const units = d.base === 1024 ? BINARY_BYTES : DECIMAL_BYTES;
    return [
      numberPart(scaled, ctx.locale, { maximumFractionDigits: places }),
      { type: 'literal', value: ' ' },
      { type: 'unit', value: units[step]! },
    ];
  },
  speak: (value, d, ctx) => {
    const { scaled, step, places } = byteScale(d, value);
    const symbol = (d.base === 1024 ? BINARY_BYTES : DECIMAL_BYTES)[step]!;
    return speakUnit(scaled, symbol, ctx.locale, { places, grouping: true });
  },
  parse: (text, _d, ctx) => parseNumberIn(text, BYTE_UNITS, ctx.locale),
};
