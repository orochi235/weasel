/** The numbers and dimensions a property takes, written out or calculated. */
import { absolutePx } from '../properties/absoluteUnits';
import { isLengthUnit } from '../properties/lengthUnits';
import { evaluateMath, type ReadNumber } from './cssMath';
import { cssDimension } from './cssNumber';
import { closerOf, cssTokens, isDelim } from './cssTokens';
import { angleOrTime, type Quantity } from './quantity';

/** A number or a dimension in its canonical unit, a percentage in hundredths. */
export interface CssQuantity extends Quantity {
  /** Whether a function calculates it: CSS then clamps it into the range a literal would be rejected for leaving. */
  readonly math: boolean;
  /** Whether `v` is not its value, for a length in a unit only an element can resolve. A literal's still has its sign. */
  readonly unknown: boolean;
}

/** Reads a length or a percentage as written in px; null where it cannot. */
export type ResolveLength = (raw: string) => number | null;

/** The largest value a calculation comes to, a browser's own. */
const LARGEST = 3.4e38;

const readerWith = (resolve?: ResolveLength): ReadNumber => (text) => {
  const d = cssDimension(text);
  if (!d) return null;
  const { n, unit } = d;
  if (unit === '') return { type: 'number', v: n };
  if (unit === '%' && !resolve) return { type: 'percentage', v: n };
  if (unit !== '%' && !isLengthUnit(unit)) return angleOrTime(n, unit);
  const perPx = absolutePx(unit);
  const px = resolve ? resolve(text) : perPx === undefined ? null : n * perPx;
  return { type: 'length', v: px ?? n, unknown: px === null };
};

/**
 * `raw` as one number, dimension, or math function; null for anything else, and for a calculation CSS rejects. Where
 * percentages are of a length, `resolve` reads them and every other length, and all are a `length`.
 */
export function cssQuantity(raw: string, resolve?: ResolveLength): CssQuantity | null {
  const read = readerWith(resolve);
  if (!raw.includes('(')) {
    const q = read(raw);
    return q && { type: q.type, v: q.v, unknown: q.unknown === true, math: false };
  }
  const toks = [...cssTokens(raw)];
  if (toks[0]?.kind !== 'function') return null;
  // A value may end with its `)`s left out, which CSS closes for it.
  const open = toks.filter((t) => closerOf(t) === ')').length - toks.filter((t) => isDelim(t, ')')).length;
  for (let i = 0; i < open; i++) toks.push({ kind: 'delim', value: ')', start: raw.length, end: raw.length });
  const math = evaluateMath(toks, 0, read);
  if (math?.end !== toks.length) return null;
  return { type: math.value.type, v: Math.max(-LARGEST, Math.min(math.value.v, LARGEST)), unknown: !math.known, math: true };
}

/** `raw` as a known `type` from `least` to `most`, in its canonical unit: a calculation outside them is clamped, and a
 *  literal there is null, as is anything else. */
export function cssValueWithin(raw: string, type: Quantity['type'], least = -Infinity, most = Infinity): number | null {
  const q = cssQuantity(raw);
  if (q?.type !== type || q.unknown) return null;
  const v = Math.max(least, Math.min(q.v, most));
  return q.math || v === q.v ? v : null;
}

/** Whether `raw` is one of `types`, a literal no less than `least`. A bare 0 is a length and an angle, though a calculation
 *  of 0 is neither, and a percentage adds to a length where both are taken. */
export const numeric = (types: readonly Quantity['type'][], least = -Infinity): ((raw: string) => boolean) => (raw) => {
  const q = cssQuantity(raw);
  if (!q) return types.includes('length') && types.includes('percentage') && cssQuantity(raw, () => null)?.type === 'length';
  if (!q.math && q.v < least) return false;
  return types.includes(q.type) || (q.type === 'number' && !q.math && q.v === 0 && (types.includes('length') || types.includes('angle')));
};
