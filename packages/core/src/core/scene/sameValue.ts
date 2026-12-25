import { deepEqual } from '@weasel-js/registry';

/** Structural equality over plain objects and arrays, by `deepEqual`; anything else by identity. The identity check
 *  comes first, since every pose write asks this and most compare a value with itself. */
export function sameValue(a: unknown, b: unknown): boolean {
  return Object.is(a, b) || deepEqual(a, b);
}
