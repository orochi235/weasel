import { deepEqual, getOwn, isPlainObject } from '@weasel-js/registry';

/** Structural equality over plain objects and arrays, by `deepEqual`; anything else by identity. Every pose write
 *  asks this, so a value compared with itself, or a flat plain object such as a pose, is answered here without
 *  `deepEqual`'s bookkeeping, as `deepEqual` would answer it. */
export function sameValue(a: unknown, b: unknown): boolean {
  return Object.is(a, b) || (flatVerdict(a, b) ?? deepEqual(a, b));
}

const isEnumerable = Object.prototype.propertyIsEnumerable;

/** `deepEqual(a, b)` for two plain objects whose own keys are strings and whose values differ or are not objects;
 *  `undefined`, deciding nothing, for anything else. */
function flatVerdict(a: unknown, b: unknown): boolean | undefined {
  if (!isPlainObject(a) || !isPlainObject(b)) return undefined;
  if (Object.getOwnPropertySymbols(a).length > 0 || Object.getOwnPropertySymbols(b).length > 0) return undefined;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  let nested = false;
  for (const k of keys) {
    if (!isEnumerable.call(b, k)) return false;
    const va = a[k];
    const vb = getOwn(b, k);
    if (Object.is(va, vb)) continue;
    // A pair of values that are not both objects can only be equal by identity, which they are not.
    if (typeof va !== 'object' || va === null || typeof vb !== 'object' || vb === null) return false;
    nested = true;
  }
  return nested ? undefined : true;
}
