import type { BadgeCorner } from '../types';

const CORNERS: readonly BadgeCorner[] = ['tl', 'tr', 'bl', 'br'];

/** `lightFrom` as a corner, or a `RangeError` naming the `effect` it was given to. */
export function lightCorner(lightFrom: unknown, effect: string): BadgeCorner {
  if (CORNERS.includes(lightFrom as BadgeCorner)) return lightFrom as BadgeCorner;
  throw new RangeError(`a ${effect} effect's lightFrom must be 'tl', 'tr', 'bl', or 'br', not ${shown(lightFrom)}`);
}

/** `value` as an error message shows it, for any value at all: a bigint, a symbol, or a cyclic object too. */
function shown(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'object' && value !== null) return Array.isArray(value) ? 'an array' : 'an object';
  return String(value);
}
