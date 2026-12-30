import { escapeMarkup, spokenSign, type DisplayKind, type FormatContext, type Part } from '../kind';
import { latinDigits, MINUS_SIGN, parseNumberIn, withoutBidiMarks } from '../number';

/**
 * A mantissa times a power of ten at `digits` significant figures (default 3),
 * trailing zeros kept: `1.23 × 10⁶`. `engineering` keeps the exponent a multiple
 * of three (`12.3 × 10³`); `form: 'e'` writes it the way code does (`1.23e6`).
 * Zero shows as `0`.
 */
export type ScientificDisplay = {
  kind: 'scientific';
  digits?: number;
  engineering?: boolean;
  form?: 'superscript' | 'e';
};

/** A {@link ScientificDisplay}. */
export function scientific(options: Omit<ScientificDisplay, 'kind'> = {}): ScientificDisplay {
  return { kind: 'scientific', ...options };
}

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const superscript = (n: number): string =>
  (n < 0 ? '⁻' : '') + [...String(Math.abs(n))].map((d) => SUPERSCRIPT[Number(d)]).join('');

type Split = { mantissa: string; exponent: number } | null;

/** The mantissa as the locale writes it and the exponent, or null for zero. */
function split(value: number, d: ScientificDisplay, locale: string): Split {
  if (value === 0) return null;
  const digits = d.digits ?? 3;
  const nf = new Intl.NumberFormat(locale, {
    notation: d.engineering ? 'engineering' : 'scientific',
    minimumSignificantDigits: digits,
    maximumSignificantDigits: digits,
  });
  let mantissa = '';
  let exponent = '';
  for (const p of nf.formatToParts(value)) {
    if (p.type === 'exponentSeparator') continue;
    if (p.type === 'exponentMinusSign') exponent += '-';
    else if (p.type === 'exponentInteger') exponent += latinDigits(p.value, locale);
    else mantissa += p.type === 'minusSign' ? MINUS_SIGN : p.value;
  }
  return { mantissa, exponent: Number(exponent) };
}

const zeroParts = (locale: string): Part[] => [{ type: 'number', value: (0).toLocaleString(locale) }];

/** `text` before the run of characters passing `test` that it ends with, and the run. */
function takeRun(text: string, test: (c: string) => boolean): [before: string, run: string] {
  let at = text.length;
  while (at > 0 && test(text[at - 1]!)) at--;
  return [text.slice(0, at), text.slice(at)];
}

/** `text` before the exponent it ends with, `³` or `^3`, and the exponent as `Number` reads it. */
function takeExponent(text: string): [before: string, exponent: string] | undefined {
  const [base, raised] = takeRun(text, (c) => SUPERSCRIPT.includes(c));
  if (raised !== '') {
    const digits = [...raised].map((c) => SUPERSCRIPT.indexOf(c)).join('');
    const sign = /[⁻⁺]$/.exec(base)?.[0] ?? '';
    return [base.slice(0, base.length - sign.length), sign === '⁻' ? `-${digits}` : digits];
  }
  const [head, digits] = takeRun(text, (c) => c >= '0' && c <= '9');
  if (digits === '') return undefined;
  const sign = /[-−+]$/.exec(head)?.[0] ?? '';
  const caret = head.slice(0, head.length - sign.length).trimEnd();
  return caret.endsWith('^') ? [caret.slice(0, -1), `${sign}${digits}`] : undefined;
}

/**
 * `× 10^n`, `x10^n`, `*10^n`, and the superscript form, rewritten as the `e` form `parseNumber` reads. Taken apart from
 * the end, leaving whatever precedes the multiplication sign for the number reader to judge.
 */
function asENotation(text: string): string {
  const power = takeExponent(text.trim());
  if (power === undefined) return text;
  const [rest, exponent] = power;
  const base = rest.trimEnd();
  if (!base.endsWith('10')) return text;
  const before = base.slice(0, -2);
  if (/^[-−+]?$/.test(before)) return `${before}1e${exponent}`;
  const times = before.trimEnd();
  return /[×xX*·]$/.test(times) ? `${times.slice(0, -1).trimEnd()}e${exponent}` : text;
}

/** The built-in `scientific` kind, to spread into a `registerDisplayKind` replacement. */
export const scientificKind: DisplayKind<ScientificDisplay> = {
  kind: 'scientific',
  format: (value, d, ctx) => {
    if (!Number.isFinite(value)) return [{ type: 'number', value: String(value) }];
    const s = split(value, d, ctx.locale);
    if (s === null) return zeroParts(ctx.locale);
    if (d.form === 'e') {
      const exponent = String(s.exponent).replace('-', MINUS_SIGN);
      return [{ type: 'number', value: s.mantissa }, { type: 'literal', value: 'e' }, { type: 'exponent', value: exponent }];
    }
    return [
      { type: 'number', value: s.mantissa },
      { type: 'literal', value: ' × ' },
      { type: 'base', value: '10' },
      { type: 'exponent', value: superscript(s.exponent) },
    ];
  },
  speak: (value, d, ctx: FormatContext) => {
    if (!Number.isFinite(value)) return String(value);
    const s = split(value, d, ctx.locale);
    if (s === null) return zeroParts(ctx.locale)[0]!.value;
    return spokenSign(`${s.mantissa} times 10 to the power of ${spokenSign(String(s.exponent), ctx.locale)}`, ctx.locale);
  },
  parse: (text, _d, ctx) => parseNumberIn(asENotation(latinDigits(text, ctx.locale)), undefined, ctx.locale),
  mathml: (value, d, ctx) => {
    if (!Number.isFinite(value)) return undefined;
    const s = split(value, d, ctx.locale);
    if (s === null) return undefined;
    const sign = value < 0 ? `<mo>${MINUS_SIGN}</mo>` : '';
    const mantissa = `${sign}<mn>${escapeMarkup(withoutBidiMarks(s.mantissa).replace(MINUS_SIGN, ''))}</mn>`;
    const power = s.exponent < 0 ? `<mrow><mo>${MINUS_SIGN}</mo><mn>${-s.exponent}</mn></mrow>` : `<mn>${s.exponent}</mn>`;
    return `<math>${mantissa}<mo>×</mo><msup><mn>10</mn>${power}</msup></math>`;
  },
};
