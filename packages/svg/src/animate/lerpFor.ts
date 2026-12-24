import type { ClipKey } from '@weasel-js/animator';
import { lerp } from '@weasel-js/geom';
import { pathPartsOf, sameCommands, writePathData } from '../smilPathData';

/** `a` to `b` of `prop` at `k`, or null where the values do not lerp; path data lerps where its commands match. */
export function lerpFor(prop: string, a: ClipKey['value'], b: ClipKey['value'], k: number): ClipKey['value'] | null {
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, k);
  if (prop === 'd' && typeof a === 'string' && typeof b === 'string') {
    const [from, to] = [pathPartsOf(a), pathPartsOf(b)];
    return sameCommands(from, to) ? writePathData(from, from.numbers.map((n, i) => lerp(n, to.numbers[i], k))) : null;
  }
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v) => typeof v === 'number')) {
    return (a as number[]).map((v, i) => lerp(v, b[i] as number, k));
  }
  return null;
}
