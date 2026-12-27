/** The most decimal places {@link decimalPlaces} answers: what `toFixed` and `Intl` take in every engine. */
export const MAX_DECIMAL_PLACES = 20;

/**
 * The decimal places `n` is written with, up to {@link MAX_DECIMAL_PLACES}: `0.25` has two, `2.5` one, and
 * exponent form counts too, `1.5e-7` eight. A whole number, `1e21` included, has none, and so does a value
 * that is not finite.
 */
export function decimalPlaces(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const text = String(n);
  const e = text.indexOf('e');
  const mantissa = e < 0 ? text : text.slice(0, e);
  const dot = mantissa.indexOf('.');
  const places = (dot < 0 ? 0 : mantissa.length - dot - 1) - (e < 0 ? 0 : Number(text.slice(e + 1)));
  return Math.min(MAX_DECIMAL_PLACES, Math.max(0, places));
}

/**
 * `n` written with `places` decimals, so a sum of steps lands on `0.3` and not `0.30000000000000004` — unless one of
 * `operands` is finer than `places` can write (toFixed stops at twenty), when rounding would lose it: then `n` as is.
 */
export function fixedTo(n: number, places: number, ...operands: number[]): number {
  return operands.every((o) => Number(o.toFixed(places)) === o) ? Number(n.toFixed(places)) : n;
}

/** `n` to the nearest whole number, a half away from zero, as `Intl` rounds one: `Math.round(-2.5)` is −2. */
export function roundWhole(n: number): number {
  const r = Math.sign(n) * Math.round(Math.abs(n));
  return r === 0 ? 0 : r;
}

/** `n` times `10 ** power`, moved through its shortest decimal form so 0.145 at 2 is 14.5 and not 14.499999999999998. */
export function shiftedDecimal(n: number, power: number): number {
  if (!Number.isFinite(n)) return n;
  const [mantissa, exponent = '0'] = String(n).split('e');
  return Number(`${mantissa}e${Number(exponent) + power}`);
}

/** Round at a decimal place using the same half-away rule as Intl. */
export function roundToPlaces(n: number, places: number): number {
  const shifted = shiftedDecimal(n, places);
  return Math.abs(shifted) < Number.MAX_SAFE_INTEGER ? shiftedDecimal(roundWhole(shifted), -places) : n;
}

/** `n`'s shortest decimal form as digits and a power of ten, unsigned: 1.025 is `[1025n, -3]`. */
export function decimalDigits(n: number): [digits: bigint, power: number] {
  const [mantissa, exponent = '0'] = String(Math.abs(n)).split('e');
  const [whole, fraction = ''] = mantissa!.split('.');
  return [BigInt(whole! + fraction), Number(exponent) - fraction.length];
}

/** `n` times the whole number `factor`, through its shortest decimal form: 1.001 by 1000 is 1001, not 1000.9999999999999. */
export function timesWhole(n: number, factor: number): number {
  if (!Number.isFinite(n) || Number.isInteger(n)) return n * factor;
  const [digits, power] = decimalDigits(n);
  return Math.sign(n) * Number(`${digits * BigInt(factor)}e${power}`);
}
