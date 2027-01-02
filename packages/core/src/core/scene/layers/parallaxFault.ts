import { isFiniteNumber, isPlainObject } from '@weasel-js/registry';

const isXY = (v: unknown): boolean => isPlainObject(v) && isFiniteNumber(v.x) && isFiniteNumber(v.y);

/** What is wrong with `p` as `ParallaxOptions`, or `null`. */
export function parallaxFault(p: unknown): string | null {
  if (!isPlainObject(p)) return 'is not an object';
  if (!isFiniteNumber(p.pan) && !isXY(p.pan)) return 'has a `pan` that is neither a number nor an `{ x, y }`';
  if (p.zoom !== undefined && !isFiniteNumber(p.zoom) && !isXY(p.zoom)) return 'has a `zoom` that is neither a number nor an `{ x, y }`';
  if (p.anchor !== undefined && !isXY(p.anchor)) return 'has an `anchor` that is not an `{ x, y }`';
  return null;
}
