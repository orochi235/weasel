import { numberPart, spokenSign, type DisplayKind } from '../kind';
import { parseNumberIn } from '../number';
import { roundWhole } from '../places';

/**
 * A whole number in Roman numerals, `XII`. Spoken as the plain number, since a
 * screen reader otherwise spells the letters out. The value rounds to the nearest
 * whole number, with halves away from zero. A rounded value outside 1–3999
 * shows as a plain number.
 */
export type RomanDisplay = {
  kind: 'roman';
  lower?: boolean;
};

/** A {@link RomanDisplay}. */
export function roman(options: Omit<RomanDisplay, 'kind'> = {}): RomanDisplay {
  return { kind: 'roman', ...options };
}

const NUMERALS: readonly [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

/** `n` rounded to the nearest whole number, with halves away from zero, as Roman numerals.
 *  Returns undefined when the rounded value is outside 1–3999. */
export function toRoman(n: number): string | undefined {
  let rest = roundWhole(n);
  if (!(rest >= 1 && rest <= 3999)) return undefined;
  let out = '';
  for (const [v, s] of NUMERALS) {
    while (rest >= v) {
      out += s;
      rest -= v;
    }
  }
  return out;
}

/** The value of well-formed Roman numerals, either case, as letters or as the Unicode numerals (`Ⅻ`); NaN otherwise. */
export function fromRoman(text: string): number {
  // Compatibility folding spells a Unicode numeral in letters: `Ⅻ` is `XII`.
  const t = text.normalize('NFKC').trim().toUpperCase();
  if (!/^[MDCLXVI]+$/.test(t)) return Number.NaN;
  let total = 0;
  let i = 0;
  for (const [v, s] of NUMERALS) {
    while (t.startsWith(s, i)) {
      total += v;
      i += s.length;
    }
  }
  // Anything left unread, or a non-canonical spelling such as `IIII`, is not a numeral.
  return i === t.length && toRoman(total) === t ? total : Number.NaN;
}

/** The built-in `roman` kind, to spread into a `registerDisplayKind` replacement. */
export const romanKind: DisplayKind<RomanDisplay> = {
  kind: 'roman',
  format: (value, d, ctx) => {
    const r = toRoman(value);
    if (r === undefined) return [numberPart(value, ctx.locale, { maximumFractionDigits: 0 })];
    return [{ type: 'numeral', value: d.lower ? r.toLowerCase() : r }];
  },
  speak: (value, _d, ctx) => spokenSign(numberPart(roundWhole(value), ctx.locale, { maximumFractionDigits: 0, useGrouping: false }).value, ctx.locale),
  parse: (text, _d, ctx) => {
    const r = fromRoman(text);
    return Number.isNaN(r) ? roundWhole(parseNumberIn(text, undefined, ctx.locale)) : r;
  },
};

/** A whole number as an ordinal: `1st`, `22nd`, `113th`. English suffixes;
 *  in any other locale the number shows alone. */
export type OrdinalDisplay = {
  kind: 'ordinal';
};

/** An {@link OrdinalDisplay}. */
export function ordinal(): OrdinalDisplay {
  return { kind: 'ordinal' };
}

const SUFFIXES: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' };

/** The built-in `ordinal` kind, to spread into a `registerDisplayKind` replacement. */
export const ordinalKind: DisplayKind<OrdinalDisplay> = {
  kind: 'ordinal',
  format: (value, _d, ctx) => {
    const n = roundWhole(value);
    const number = numberPart(n, ctx.locale, { maximumFractionDigits: 0 });
    if (!Number.isFinite(n) || new Intl.Locale(ctx.locale).language !== 'en') return [number];
    return [number, { type: 'ordinal', value: englishSuffix(n) }];
  },
  parse: (text, _d, ctx) => {
    const suffix = /(st|nd|rd|th)\s*$/i.exec(text);
    if (!suffix) return roundWhole(parseNumberIn(text, undefined, ctx.locale));
    // A suffix names the ordinal of a whole number, so it has to be that number's own: `22nd`, never `22th` or `2.5th`.
    const n = parseNumberIn(text.slice(0, suffix.index), undefined, ctx.locale);
    if (!Number.isInteger(n)) return Number.NaN;
    return suffix[1]!.toLowerCase() === englishSuffix(n) ? n : Number.NaN;
  },
};

function englishSuffix(n: number): string {
  return SUFFIXES[new Intl.PluralRules('en-US', { type: 'ordinal' }).select(n)] ?? 'th';
}
