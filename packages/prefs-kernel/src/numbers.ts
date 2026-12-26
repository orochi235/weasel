// Decimal and infinity rules, written out here so the package depends on nothing. `@weasel-js/quantity` formats a
// linear unit by the same rules, and prefs-schema's `unit.drift.pbt.test.ts` holds the two together.

/** The minus sign display text is written with (U+2212), as `@weasel-js/quantity`'s `MINUS_SIGN`. */
const MINUS_SIGN = '\u2212';

/** Which ends of a number's range stand for infinity. */
export type Endless = 'min' | 'max' | 'both';

/** Whether `n` is an infinity that `endless` allows as a value. */
export function endlessAllows(endless: Endless | undefined, n: number): boolean {
  return (n === Infinity && (endless === 'both' || endless === 'max')) || (n === -Infinity && (endless === 'both' || endless === 'min'));
}

/** The most decimal places {@link decimalPlaces} answers. */
const MAX_DECIMAL_PLACES = 20;

/** The decimal places `n` is written with, exponent form included, up to twenty; none for a value that is not finite. */
export function decimalPlaces(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const text = String(n);
  const e = text.indexOf('e');
  const mantissa = e < 0 ? text : text.slice(0, e);
  const dot = mantissa.indexOf('.');
  const places = (dot < 0 ? 0 : mantissa.length - dot - 1) - (e < 0 ? 0 : Number(text.slice(e + 1)));
  return Math.min(MAX_DECIMAL_PLACES, Math.max(0, places));
}

/** `a + b` without the dust of adding decimals in binary, unless one is finer than `toFixed` can write. */
function addDecimals(a: number, b: number): number {
  if (b === 0) return a;
  const places = Math.max(decimalPlaces(a), decimalPlaces(b));
  const written = [a, b].every((o) => Number(o.toFixed(places)) === o);
  return written ? Number((a + b).toFixed(places)) : a + b;
}

/** `stored`, a value of a linear unit worth `scale` with its zero at `offset`, as the number shown, unrounded. */
export function shownLinear(stored: number, scale: number, offset: number): number {
  return addDecimals(scale === 1 ? stored : stored / scale, addDecimals(0, -offset) / scale);
}

/** `shown` as text to `places` decimals, padded to them under `pad`, rounding the decimal `shown` is written as. */
function decimalText(shown: number, places: number, pad: boolean): string {
  if (Math.abs(shown) >= 1e21) return String(shown);
  return new Intl.NumberFormat('en-US', {
    useGrouping: false,
    maximumFractionDigits: places,
    minimumFractionDigits: pad ? places : 0,
  }).format(shown);
}

/** `stored`, a value of a linear unit worth `scale` with its zero at `offset`, as the number shown to `places`
 *  decimals: the number {@link formatLinear} writes, so a value and its text never round apart. */
export function roundLinear(stored: number, scale: number, offset: number, places: number): number {
  const shown = shownLinear(stored, scale, offset);
  return Number.isFinite(shown) ? Number(decimalText(shown, places, false)) : shown;
}

/** A number's text with its minus signs, an exponent's too, written U+2212. */
export const withMinusSign = (text: string): string => text.replaceAll('-', MINUS_SIGN);

/** `stored`, a value of a linear unit worth `scale` with its zero at `offset`, as display text: to `places` decimals,
 *  padded to them under `pad`, a negative with U+2212. An infinity is its sign and `∞`. */
export function formatLinear(stored: number, scale: number, offset: number, places: number, pad: boolean): string {
  const shown = shownLinear(stored, scale, offset);
  if (!Number.isFinite(shown)) return Number.isNaN(shown) ? 'NaN' : shown > 0 ? '∞' : `${MINUS_SIGN}∞`;
  const text = decimalText(shown, places, pad);
  return text.startsWith('-') && Number(text) === 0 ? text.slice(1) : withMinusSign(text);
}
