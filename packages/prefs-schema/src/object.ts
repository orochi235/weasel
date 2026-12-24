import { getOwn, isPlainObject } from '@weasel-js/registry';
import type { PrefObject } from './schema';

const isObject = isPlainObject;

/**
 * The object a write to one field of an `object` leaf starts from: `held` itself where it is one. Where it is
 * not, the write has to make a whole object, so it starts from a held scalar lifted by the leaf's `fromScalar`,
 * else from the leaf's `default`: one field on its own is a stroke with a width and no paint.
 */
export function prefObjectBase(pref: PrefObject, held: unknown): Record<string, unknown> {
  return prefObjectOf(pref, held) ?? (isObject(pref.default) ? pref.default : {});
}

/** The object an `object` leaf's value `held` reads as: `held` where it is one, else the scalar it holds lifted by
 *  `fromScalar`, which a write to a field would start from; `undefined` where it holds neither. */
export function prefObjectOf(pref: PrefObject, held: unknown): Record<string, unknown> | undefined {
  if (isObject(held)) return held;
  const lifted = held === undefined ? undefined : prefLiftScalar(pref, held);
  return isObject(lifted) ? lifted : undefined;
}

/** What the leaf's `fromScalar` lifts `held` to, `undefined` where it has none or it throws: a scalar it refuses is an invalid value. */
export function prefLiftScalar(pref: PrefObject, held: unknown): unknown {
  try {
    return pref.fromScalar?.(held);
  } catch {
    return undefined;
  }
}

/** The value of the field `key` in `held`. A dotted key (`'nib.angle'`) names a field of a field. */
export function prefObjectField(held: Record<string, unknown> | undefined, key: string): unknown {
  let cursor: unknown = held;
  for (const step of key.split('.')) {
    if (!isObject(cursor)) return undefined;
    cursor = getOwn(cursor, step);
  }
  return cursor;
}

/** The object an `object` leaf holds after one of its fields is set: {@link prefObjectBase} with `key` at
 *  `value`, or without the key for `undefined`. A dotted key sets a field of a field, making the objects on
 *  the way, and clearing one drops an object it leaves empty and leaves alone a value that holds no such field. */
export function prefObjectWithField(pref: PrefObject, held: unknown, key: string, value: unknown): Record<string, unknown> {
  return withField(prefObjectBase(pref, held), key.split('.'), value);
}

function withField(base: Record<string, unknown>, [step, ...rest]: string[], value: unknown): Record<string, unknown> {
  const held = getOwn(base, step);
  if (value === undefined && rest.length > 0 && !isObject(held)) return base;
  const next = rest.length === 0 ? value : withField(isObject(held) ? held : {}, rest, value);
  if (value === undefined && (rest.length === 0 ? !Object.hasOwn(base, step) : next === held)) return base;
  const drops = next === undefined || (rest.length > 0 && Object.keys(next as object).length === 0);
  if (!drops) return { ...base, [step]: next };
  const { [step]: _dropped, ...kept } = base;
  return kept;
}
