import { intlParts, spokenSign, textOf, type DisplayKind } from '../kind';
import { belowCompact, formatCompactIn, parseNumberIn } from '../number';
import { roundWhole } from '../places';

/** What {@link decimal} takes. `places` fixes the decimals, trailing zeros included;
 *  otherwise up to `maxPlaces` (default 3) show and trailing zeros drop. */
export type DecimalOptions = (
  | { places: number; maxPlaces?: never }
  | { places?: never; maxPlaces?: number }
) & {
  /** Thousands separators. Default true. */
  grouping?: boolean;
};

/** A plain number, its decimals set by {@link DecimalOptions}. */
export type DecimalDisplay = { kind: 'decimal' } & DecimalOptions;

/** A {@link DecimalDisplay}. */
export function decimal(options: DecimalOptions = {}): DecimalDisplay {
  return { kind: 'decimal', ...options };
}

/** The built-in `decimal` kind, to spread into a `registerDisplayKind` replacement. */
export const decimalKind: DisplayKind<DecimalDisplay> = {
  kind: 'decimal',
  format: (value, d, ctx) => intlParts(value, ctx.locale, decimalOptions(d)),
  speak: (value, d, ctx) => spokenSign(textOf(intlParts(value, ctx.locale, decimalOptions(d))), ctx.locale),
  parse: (text, _d, ctx) => parseNumberIn(text, undefined, ctx.locale),
};

function decimalOptions(d: DecimalDisplay): Intl.NumberFormatOptions {
  const grouping = d.grouping ?? true;
  return d.places === undefined
    ? { maximumFractionDigits: d.maxPlaces ?? 3, useGrouping: grouping }
    : { minimumFractionDigits: d.places, maximumFractionDigits: d.places, useGrouping: grouping };
}

/** A whole number, rounded. */
export type IntegerDisplay = {
  kind: 'integer';
  grouping?: boolean;
};

/** An {@link IntegerDisplay}. */
export function integer(options: Omit<IntegerDisplay, 'kind'> = {}): IntegerDisplay {
  return { kind: 'integer', ...options };
}

/** The built-in `integer` kind, to spread into a `registerDisplayKind` replacement. */
export const integerKind: DisplayKind<IntegerDisplay> = {
  kind: 'integer',
  format: (value, d, ctx) =>
    intlParts(value, ctx.locale, { maximumFractionDigits: 0, useGrouping: d.grouping ?? true }),
  speak: (value, d, ctx) =>
    spokenSign(textOf(integerKind.format(value, d, ctx)), ctx.locale),
  parse: (text, _d, ctx) => roundWhole(parseNumberIn(text, undefined, ctx.locale)),
};

/**
 * Below 1,000 at `places` decimals, from 1,000 up at three significant figures
 * with a magnitude suffix (`40.0K`, `2.00M`), so a readout holds one width;
 * past 999T, with an exponent (`1.00e15`). Spoken long: `2 million`.
 */
export type CompactDisplay = {
  kind: 'compact';
  places?: number;
};

/** A {@link CompactDisplay}. */
export function compact(options: Omit<CompactDisplay, 'kind'> = {}): CompactDisplay {
  return { kind: 'compact', ...options };
}

/** The built-in `compact` kind, to spread into a `registerDisplayKind` replacement. */
export const compactKind: DisplayKind<CompactDisplay> = {
  kind: 'compact',
  format: (value, d, ctx) => {
    const text = formatCompactIn(value, d.places ?? 0, ctx.locale);
    const m = /^(.*?[^A-Za-z])([A-Za-z]+)$/.exec(text);
    return m
      ? [
          { type: 'number', value: m[1]! },
          { type: 'compact', value: m[2]! },
        ]
      : [{ type: 'number', value: text }];
  },
  speak: (value, d, ctx) =>
    spokenSign(
      textOf(
        belowCompact(value, d.places ?? 0)
          ? compactKind.format(value, d, ctx)
          : intlParts(value, ctx.locale, {
              notation: 'compact',
              compactDisplay: 'long',
              maximumSignificantDigits: 3,
            }),
      ),
      ctx.locale,
    ),
  parse: (text, _d, ctx) => parseNumberIn(text, undefined, ctx.locale),
};
