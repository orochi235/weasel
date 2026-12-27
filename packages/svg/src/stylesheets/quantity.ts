/** A CSS number or dimension in its canonical unit: px for a length, dppx for a resolution, degrees for an angle, ms for a time. */

import { cssUnescape, getOwn } from '@weasel-js/registry';
import { absolutePx } from '../properties/absoluteUnits';
import { viewportUnitPx } from './viewportUnits';

export interface Quantity {
  readonly type: 'number' | 'length' | 'resolution' | 'percentage' | 'angle' | 'time';
  readonly v: number;
}

export type Sized = { readonly width: number; readonly height: number };

/** What a length in a query is of. */
export interface LengthContext<E = Sized> {
  readonly env: E;
  /** How many px an `em` or a `rem` is. */
  readonly fontPx: number;
}

const DPPX: Readonly<Record<string, number>> = { dppx: 1, x: 1, dpi: 1 / 96, dpcm: 2.54 / 96 };
const OTHER_UNITS: Readonly<Record<string, readonly [type: 'angle' | 'time', per: number]>> = {
  deg: ['angle', 1], rad: ['angle', 180 / Math.PI], turn: ['angle', 360], grad: ['angle', 0.9], s: ['time', 1000], ms: ['time', 1],
};

/** `n` of `unit`, lowercase, where that is an angle's or a time's; null for any other. */
export function angleOrTime(n: number, unit: string): Quantity | null {
  const known = getOwn(OTHER_UNITS, unit);
  return known ? { type: known[0], v: n * known[1] } : null;
}

const NUMERIC = /^[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?/i;

/** The px in one `unit`, lowercase; undefined for one that is not a length's. */
function pxPer(unit: string, { env, fontPx }: LengthContext): number | undefined {
  switch (unit) {
    case 'em': case 'rem': return fontPx;
    case 'ex': case 'ch': return fontPx / 2;
    default: return absolutePx(unit) ?? viewportUnitPx(unit, env);
  }
}

/** The quantity a `number` token's text writes, and whether with no dot, exponent, or unit; null in a unit no calculation in a query takes. */
export function quantityOf(text: string, ctx: LengthContext): Quantity & { readonly integer: boolean } | null {
  const digits = NUMERIC.exec(text)![0];
  const unit = cssUnescape(text.slice(digits.length)).toLowerCase();
  const n = parseFloat(digits);
  if (unit === '') return { type: 'number', v: n, integer: /^[+-]?\d+$/.test(digits) };
  const px = pxPer(unit, ctx);
  if (px !== undefined) return { type: 'length', v: n * px, integer: false };
  const dppx = getOwn(DPPX, unit);
  const q: Quantity | null = dppx === undefined ? angleOrTime(n, unit) : { type: 'resolution', v: n * dppx };
  return q && { ...q, integer: false };
}
