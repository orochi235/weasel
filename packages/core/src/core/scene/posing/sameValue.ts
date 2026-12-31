import { deepEqual } from '@weasel-js/registry';

/** Structural equality over plain objects and arrays, by `deepEqual`; anything else by identity. Every pose write
 *  asks this, so the common shapes are `deepEqual`'s fast path: see its `quickCompare`. */
export function sameValue(a: unknown, b: unknown): boolean {
  return deepEqual(a, b);
}
