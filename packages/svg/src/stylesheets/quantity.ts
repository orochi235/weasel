/** A CSS number or dimension in a query's canonical unit: px for a length, dppx for a resolution. */

import { cssUnescape, getOwn } from '@weasel-js/registry';
import { absolutePx } from '../properties/absoluteUnits';
import { viewportUnitPx } from './viewportUnits';

export interface Quantity {
  readonly type: 'number' | 'length' | 'resolution';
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
const NUMERIC = /^[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?/i;

/** The px in one `unit`, lowercase; undefined for one that is not a length's. */
function pxPer(unit: string, { env, fontPx }: LengthContext): number | undefined {
  switch (unit) {
    case 'em': case 'rem': return fontPx;
    case 'ex': case 'ch': return fontPx / 2;
    default: return absolutePx(unit) ?? viewportUnitPx(unit, env);
  }
}

/** The quantity a `number` token's text writes, and whether with no dot, exponent, or unit; null in a unit no query takes. */
export function quantityOf(text: string, ctx: LengthContext): Quantity & { readonly integer: boolean } | null {
  const digits = NUMERIC.exec(text)![0];
  const unit = cssUnescape(text.slice(digits.length)).toLowerCase();
  const n = parseFloat(digits);
  if (unit === '') return { type: 'number', v: n, integer: /^[+-]?\d+$/.test(digits) };
  const px = pxPer(unit, ctx);
  if (px !== undefined) return { type: 'length', v: n * px, integer: false };
  const dppx = getOwn(DPPX, unit);
  return dppx === undefined ? null : { type: 'resolution', v: n * dppx, integer: false };
}
