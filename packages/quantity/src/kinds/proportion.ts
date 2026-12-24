import { escapeMarkup, intlParts, numberPart, signed, spokenSign, textOf, type DisplayKind, type Part } from '../kind';
import { finiteOrNaN, latinDigits, MINUS_SIGN, parseNumberIn, unsignedZero } from '../number';
import { roundToPlaces, shiftedDecimal } from '../places';

/** A share of one as a percentage: 0.25 shows `25%`. Typed text reads as
 *  percent with or without the sign. */
export type PercentDisplay = {
  kind: 'percent';
  /** Most decimals shown. Default 0. */
  places?: number;
  /** Show `places` decimals always, trailing zeros included: `10.0%`, not `10%`. */
  fixed?: boolean;
};

/** A {@link PercentDisplay}. */
export function percent(options: Omit<PercentDisplay, 'kind'> = {}): PercentDisplay {
  return { kind: 'percent', ...options };
}

/** The built-in `percent` kind, to spread into a `registerDisplayKind` replacement. */
export const percentKind: DisplayKind<PercentDisplay> = {
  kind: 'percent',
  format: (value, d, ctx) =>
    intlParts(value, ctx.locale, { style: 'percent', maximumFractionDigits: d.places ?? 0, ...(d.fixed ? { minimumFractionDigits: d.places ?? 0 } : {}) }),
  speak: (value, d, ctx) =>
    spokenSign(
      textOf(
        intlParts(shiftedDecimal(value, 2), ctx.locale, {
          style: 'unit',
          unit: 'percent',
          unitDisplay: 'long',
          maximumFractionDigits: d.places ?? 0,
          ...(d.fixed ? { minimumFractionDigits: d.places ?? 0 } : {}),
        }),
      ),
      ctx.locale,
    ),
  parse: (text, _d, ctx) => parseNumberIn(withoutPercentSign(text, ctx.locale), undefined, ctx.locale) / 100,
};

/**
 * Percent text without its sign, which a locale writes after the number
 * (`25%`), before it (`%25` in `tr-TR`, inside the minus), as `٪`, or wrapped
 * in bidi marks.
 */
function withoutPercentSign(text: string, locale: string): string {
  // Trimmed piece by piece: a pattern of optional parts between `\s*`s backtracks in time quadratic in a run of spaces.
  let t = latinDigits(text, locale).trim();
  const sign = /^[-+\u2212]/.test(t) ? t[0]! : '';
  t = t.slice(sign.length).trimStart();
  if (/^[%٪]/.test(t)) t = t.slice(1).trimStart();
  else if (/[%٪]$/.test(t)) t = t.slice(0, -1).trimEnd();
  return sign + t;
}

/**
 * The nearest fraction whose denominator is at most `maxDenominator`, as
 * `[numerator, denominator]` in lowest terms with the sign on the numerator.
 * Walks the continued fraction and settles the last step on the best
 * semiconvergent, which is the closest any denominator in range can get.
 * A cap under 1 is 1.
 */
export function nearestFraction(x: number, maxDenominator: number): [number, number] {
  if (!Number.isFinite(x)) return [x, 1];
  if (!(maxDenominator >= 1)) maxDenominator = 1;
  const sign = x < 0 ? -1 : 1;
  const target = Math.abs(x);
  let [h0, h1, k0, k1] = [0, 1, 1, 0];
  let y = target;
  for (let i = 0; i < 64; i++) {
    const a = Math.floor(y);
    const k2 = a * k1 + k0;
    if (k2 > maxDenominator) {
      const t = Math.floor((maxDenominator - k0) / k1);
      const [hs, ks] = [t * h1 + h0, t * k1 + k0];
      if (Math.abs(hs / ks - target) < Math.abs(h1 / k1 - target)) [h1, k1] = [hs, ks];
      break;
    }
    [h0, h1, k0, k1] = [h1, a * h1 + h0, k1, k2];
    const rest = y - a;
    if (rest < 1e-12 || Math.abs(h1 / k1 - target) < 1e-15) break;
    y = 1 / rest;
  }
  return [sign * h1, k1];
}

/**
 * `nearestFraction` with the denominator budget divided by the value's size, so a fraction never carries more
 * precision than a reader can take in: 749.8 is `750`, not `15746/21`, while values under 1 keep all of it.
 */
export function readableFraction(x: number, maxDenominator: number): [number, number] {
  return nearestFraction(x, Math.max(1, Math.floor(maxDenominator / Math.max(1, Math.abs(x)))));
}

/**
 * A constant a fraction can count in: `π`, so 3π/4 shows as `3π/4` rather
 * than `2.356`. `names` are what may be typed for it besides the symbol.
 */
export interface NamedConstant {
  symbol: string;
  value: number;
  /** How it is read aloud: `pi`. */
  spoken: string;
  names?: readonly string[];
}

/** The constants `fraction({ of })` knows by symbol. */
export const CONSTANTS = {
  π: { symbol: 'π', value: Math.PI, spoken: 'pi', names: ['pi'] },
  τ: { symbol: 'τ', value: 2 * Math.PI, spoken: 'tau', names: ['tau'] },
  e: { symbol: 'e', value: Math.E, spoken: 'e' },
} as const satisfies Record<string, NamedConstant>;

/** How a `fraction` display picks and writes its fraction. */
export type FractionOptions = {
  /** Largest denominator for a value under 1, default 64; a larger value gets proportionally fewer. */
  maxDenominator?: number;
  /**
   * `inline` (default) writes `1/12`. `diagonal` writes `¹⁄₁₂` — superscript
   * digits, the fraction slash, subscript digits — so the text itself is
   * diagonal wherever it is drawn, CSS or not. `stacked` writes the text and
   * HTML `inline` does and asks to be drawn as its MathML form, numerator over
   * denominator, wherever a renderer draws MathML (`QuantityText` does).
   */
  form?: 'inline' | 'diagonal' | 'stacked';
} & (
  | { mixed?: boolean; of?: never }
  | {
      /**
       * Count in a constant: with `π`, 3π/4 shows `3π/4` and is spoken `3 pi
       * over 4`. Excludes `mixed`, since `1 1/2π` reads as 1 + ½π.
       */
      of: keyof typeof CONSTANTS | NamedConstant;
      mixed?: never;
    }
);

/**
 * A value as the nearest fraction: 1/12 shows `1/12` and is spoken `1 over 12`.
 * `mixed` splits a whole part off (`1 1/2`); a whole value shows as an integer.
 * Has a MathML form, as `<mfrac>`.
 */
export type FractionDisplay = { kind: 'fraction' } & FractionOptions;

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const SUBSCRIPT = '₀₁₂₃₄₅₆₇₈₉';

const inDigits = (n: number, digits: string) => String(n).replace(/\d/g, (c) => digits[Number(c)]!);
const fromDigits = (text: string, digits: string) =>
  Number([...text].map((c) => digits.indexOf(c)).join(''));

/** A {@link FractionDisplay}. */
export function fraction(options: FractionOptions = {}): FractionDisplay {
  return { kind: 'fraction', ...options };
}

function constantOf(d: FractionDisplay): NamedConstant | undefined {
  return typeof d.of === 'string' ? CONSTANTS[d.of] : d.of;
}

/** A fraction's pieces: sign, whole part (mixed only), numerator, denominator,
 *  and the constant they count in. */
function fractionPieces(value: number, d: FractionDisplay) {
  const constant = constantOf(d);
  const [n, den] = readableFraction(constant ? value / constant.value : value, d.maxDenominator ?? 64);
  const negative = n < 0;
  const abs = Math.abs(n);
  const whole = d.mixed || den === 1 ? Math.floor(abs / den) : 0;
  return { negative, whole, num: abs - whole * den, den, constant };
}

/** A fraction typed inline (`1 1/2`) or diagonally (`1¹⁄₂`), else a plain number in `locale`'s form. */
function parseFraction(text: string, locale: string, constant?: NamedConstant): number {
  // Matched on trimmed text: a `\s*` either side of an optional sign backtracks in time quadratic in a run of spaces.
  const trimmed = text.trim();
  const inline = /^([-−+]?)\s*(?:(\d+)\s+)?(\d+)\s*[/⁄]\s*(\d+)$/.exec(trimmed);
  const diagonal = /^([-−+]?)\s*(?:(\d+)\s*)?([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\s*[/⁄]\s*([₀₁₂₃₄₅₆₇₈₉]+)$/.exec(trimmed);
  const factor = constant?.value ?? 1;
  let magnitude: number;
  if (inline) magnitude = Number(inline[2] ?? 0) + (Number(inline[3]) * factor) / Number(inline[4]);
  else if (diagonal) {
    magnitude = Number(diagonal[2] ?? 0) + (fromDigits(diagonal[3]!, SUPERSCRIPT) * factor) / fromDigits(diagonal[4]!, SUBSCRIPT);
  } else {
    const number = parseNumberIn(text, undefined, locale);
    return constant === undefined ? number : finiteOrNaN(number * factor);
  }
  const sign = (inline ?? diagonal)![1];
  return finiteOrNaN(sign === '-' || sign === MINUS_SIGN ? -magnitude : magnitude);
}

/** Where the first spelling of `constant` in `text` is, in any case, the longest at its place; undefined when none is. */
function constantIn(text: string, constant: NamedConstant): { at: number; length: number } | undefined {
  const spellings = [constant.symbol, ...(constant.names ?? [])].map((n) => n.toLowerCase()).sort((a, b) => b.length - a.length);
  const folded = text.toLowerCase();
  for (let at = 0; at < folded.length; at++) {
    const hit = spellings.find((n) => n !== '' && folded.startsWith(n, at));
    if (hit !== undefined) return { at, length: hit.length };
  }
  return undefined;
}

const SIGN = /^[-−+]/;

/**
 * A fraction counted in `constant`. After an optional sign: the constant alone, a coefficient before it, either of
 * those over a denominator (`3π/4`, `π/2`), a whole fraction before it (`3/4π`, `1 1/2π` as 1 + π/2), or an unsigned
 * coefficient after it (`π 2`). Anything else around the constant is NaN, so `π-2` and `1π.5` read as nothing.
 */
function parseConstantFraction(text: string, constant: NamedConstant, locale: string): number {
  const trimmed = text.trim();
  const sign = SIGN.exec(trimmed)?.[0] ?? '';
  const body = trimmed.slice(sign.length).trimStart();
  const found = constantIn(body, constant);
  if (found === undefined) return parseFraction(text, locale);
  // An `e` the number reader takes as an exponent belongs to the number: `1.e3` is 1000, while `2e` counts e.
  const symbol = body.slice(found.at, found.at + found.length).toLowerCase();
  if (symbol === 'e') {
    const number = parseNumberIn(text, undefined, locale);
    if (!Number.isNaN(number)) return number;
  }
  const before = body.slice(0, found.at).trim();
  const after = body.slice(found.at + found.length).trim();
  const coefficient = (t: string) => (SIGN.test(t) ? Number.NaN : parseNumberIn(t, undefined, locale));
  const over = /^[/⁄]\s*(\d+)$/.exec(after);
  let magnitude: number;
  if (after === '' && before !== '') magnitude = SIGN.test(before) ? Number.NaN : parseFraction(before, locale, constant);
  else if (after === '' || over) magnitude = ((before === '' ? 1 : coefficient(before)) * constant.value) / Number(over?.[1] ?? 1);
  else magnitude = before === '' ? coefficient(after) * constant.value : Number.NaN;
  return finiteOrNaN(sign === '-' || sign === MINUS_SIGN ? -magnitude : magnitude);
}

/** The built-in `fraction` kind, to spread into a `registerDisplayKind` replacement. */
export const fractionKind: DisplayKind<FractionDisplay> = {
  kind: 'fraction',
  format: (value, d) => {
    if (!Number.isFinite(value)) return [{ type: 'number', value: String(value) }];
    const { negative, whole, num, den, constant } = fractionPieces(value, d);
    const diagonal = d.form === 'diagonal';
    const symbol: Part[] = constant ? [{ type: 'constant', value: constant.symbol }] : [];
    const parts: Part[] = [];
    if (negative) parts.push({ type: 'sign', value: MINUS_SIGN });
    if (num === 0) {
      if (whole === 0) return [...parts, { type: 'whole', value: '0' }];
      if (!(constant && whole === 1)) parts.push({ type: 'whole', value: String(whole) });
      return [...parts, ...symbol];
    }
    if (whole > 0) {
      parts.push({ type: 'whole', value: String(whole) });
      if (!diagonal) parts.push({ type: 'literal', value: ' ' });
    }
    if (diagonal) {
      parts.push(
        { type: 'numerator', value: inDigits(num, SUPERSCRIPT) },
        { type: 'literal', value: '⁄' },
        { type: 'denominator', value: inDigits(den, SUBSCRIPT) },
        ...symbol,
      );
    } else {
      if (!(constant && num === 1)) parts.push({ type: 'numerator', value: String(num) });
      parts.push(...symbol, { type: 'literal', value: '/' }, { type: 'denominator', value: String(den) });
    }
    return parts;
  },
  speak: (value, d) => {
    if (!Number.isFinite(value)) return String(value);
    const { negative, whole, num, den, constant } = fractionPieces(value, d);
    const counted = (n: number) => (!constant ? String(n) : n === 1 ? constant.spoken : `${n} ${constant.spoken}`);
    const words = [
      whole > 0 ? counted(whole) : num === 0 ? '0' : '',
      whole > 0 && num > 0 ? 'and' : '',
      num > 0 ? `${counted(num)} over ${den}` : '',
    ].filter(Boolean);
    return `${negative ? 'minus ' : ''}${words.join(' ')}`;
  },
  parse: (typed, d, ctx) => {
    const text = latinDigits(typed, ctx.locale);
    const constant = constantOf(d);
    return constant ? parseConstantFraction(text, constant, ctx.locale) : parseFraction(text, ctx.locale);
  },
  mathml: (value, d) => {
    if (!Number.isFinite(value)) return undefined;
    const { negative, whole, num, den, constant } = fractionPieces(value, d);
    const counted = (n: number) => {
      if (!constant) return `<mn>${n}</mn>`;
      const mi = `<mi>${escapeMarkup(constant.symbol)}</mi>`;
      return n === 1 ? mi : `<mn>${n}</mn>${mi}`;
    };
    const body = [
      negative ? `<mo>${MINUS_SIGN}</mo>` : '',
      whole > 0 ? counted(whole) : num === 0 ? '<mn>0</mn>' : '',
      num > 0 ? `<mfrac>${num === 1 || !constant ? counted(num) : `<mrow>${counted(num)}</mrow>`}<mn>${den}</mn></mfrac>` : '',
    ].join('');
    return `<math>${body}</math>`;
  },
};

/** A value as a ratio `a:b` — 1/12 shows `1:12`, spoken `1 to 12`. */
export type RatioDisplay = {
  kind: 'ratio';
  /** Largest second term for a value under 1, default 64; a larger value gets proportionally fewer. */
  maxDenominator?: number;
};

/** A {@link RatioDisplay}. */
export function ratio(options: Omit<RatioDisplay, 'kind'> = {}): RatioDisplay {
  return { kind: 'ratio', ...options };
}

/** The built-in `ratio` kind, to spread into a `registerDisplayKind` replacement. */
export const ratioKind: DisplayKind<RatioDisplay> = {
  kind: 'ratio',
  format: (value, d) => {
    if (!Number.isFinite(value)) return [{ type: 'number', value: String(value) }];
    const [n, den] = readableFraction(value, d.maxDenominator ?? 64);
    return [
      { type: 'antecedent', value: signed(String(n)) },
      { type: 'literal', value: ':' },
      { type: 'consequent', value: String(den) },
    ];
  },
  speak: (value, d) => {
    if (!Number.isFinite(value)) return String(value);
    const [n, den] = readableFraction(value, d.maxDenominator ?? 64);
    return spokenSign(`${signed(String(n))} to ${den}`);
  },
  parse: (text, _d, ctx) => {
    const read = (t: string) => parseNumberIn(t, undefined, ctx.locale);
    // Split at the first colon after the first character, not by a lazy pattern, which backtracks quadratically.
    const at = text.trim().indexOf(':', 1);
    const [a, b] = [text.trim().slice(0, at), text.trim().slice(at + 1)];
    return at > 0 && b.trim() !== '' ? finiteOrNaN(read(a) / read(b)) : read(text);
  },
};

/** What {@link multiplier} takes: at most `places` decimals (default 2), or at most `figures` significant figures. */
export type MultiplierOptions = (
  | { places?: number; figures?: never }
  | { places?: never; figures: number }
) & {
  /** Default `×`. */
  symbol?: string;
};

/** A factor with a times sign: `2.5×`, spoken `2.5 times`. Typed `x` reads too. */
export type MultiplierDisplay = { kind: 'multiplier' } & MultiplierOptions;

/** A {@link MultiplierDisplay}. */
export function multiplier(options: MultiplierOptions = {}): MultiplierDisplay {
  return { kind: 'multiplier', ...options };
}

const multiplierDigits = (d: MultiplierDisplay): Intl.NumberFormatOptions =>
  d.figures === undefined ? { maximumFractionDigits: d.places ?? 2 } : { maximumSignificantDigits: d.figures };

/** The built-in `multiplier` kind, to spread into a `registerDisplayKind` replacement. */
export const multiplierKind: DisplayKind<MultiplierDisplay> = {
  kind: 'multiplier',
  format: (value, d, ctx) => [
    numberPart(value, ctx.locale, multiplierDigits(d)),
    { type: 'symbol', value: d.symbol ?? '×' },
  ],
  speak: (value, d, ctx) => spokenSign(`${numberPart(value, ctx.locale, multiplierDigits(d)).value} times`, ctx.locale),
  parse: (text, d, ctx) => {
    // The symbol matches without the spaces around it, which typed and displayed text trim differently.
    const t = text.trimEnd();
    const symbol = d.symbol?.trim();
    const own = symbol && t.endsWith(symbol)
      ? t.slice(0, t.length - symbol.length)
      : t.replace(/[x×X]$/, '');
    return parseNumberIn(own, undefined, ctx.locale);
  },
};

/**
 * A zoom factor. At 2x and below a percentage reads naturally; past it a
 * multiplier is what people say, so 2.5 shows `2.5x`. The choice is made on
 * the text shown, so a readout commits back to itself: `2x` never shows, and
 * percentages run to `205%`, short of the first multiplier past 2x, `2.1x`. Past
 * 100x a tenth is noise: `1009.74` shows `1,010x`. Typed text without a sign
 * reads as percent.
 */
export type ZoomDisplay = {
  kind: 'zoom';
};

/** A {@link ZoomDisplay}. */
export function zoom(): ZoomDisplay {
  return { kind: 'zoom' };
}

const ZOOM_PERCENT: PercentDisplay = { kind: 'percent' };

/** A zoom factor as a multiplier; a percentage is the percent kind's. */
function zoomMultiplier(z: number, locale: string): Part[] {
  const n = (v: number, grouping = false): Part => ({
    type: 'number',
    value: signed(unsignedZero(v, (x) => x.toLocaleString(locale, { useGrouping: grouping, maximumFractionDigits: 1 }))),
  });
  const tenth = roundToPlaces(z, 1);
  return tenth >= 100 ? [n(roundToPlaces(z, 0), true), { type: 'symbol', value: 'x' }] : [n(tenth), { type: 'symbol', value: 'x' }];
}

/**
 * Whether a zoom factor shows as a percentage: up to `205%`, since the first multiplier past 2x a tenth can write is
 * `2.1x`. Below it, `2x` would show; past it, `206%` would commit a factor that shows as `2.1x`.
 */
const zoomAsPercent = (z: number): boolean => roundToPlaces(z, 2) <= 2.05;

/** The built-in `zoom` kind, to spread into a `registerDisplayKind` replacement. */
export const zoomKind: DisplayKind<ZoomDisplay> = {
  kind: 'zoom',
  format: (value, _d, ctx) => {
    if (!Number.isFinite(value)) return [{ type: 'number', value: String(value) }];
    return zoomAsPercent(value) ? percentKind.format(value, ZOOM_PERCENT, ctx) : zoomMultiplier(value, ctx.locale);
  },
  speak: (value, _d, ctx) => {
    if (!Number.isFinite(value)) return String(value);
    if (zoomAsPercent(value)) return percentKind.speak!(value, ZOOM_PERCENT, ctx);
    return spokenSign(`${textOf(zoomMultiplier(value, ctx.locale).slice(0, 1))} times`, ctx.locale);
  },
  parse: (text, _d, ctx) => {
    const t = text.trim();
    if (/[x×X]$/.test(t)) return parseNumberIn(t.slice(0, -1), undefined, ctx.locale);
    return percentKind.parse!(t, ZOOM_PERCENT, ctx);
  },
};
