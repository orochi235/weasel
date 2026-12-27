import { isPlainObject } from '@weasel-js/registry';

/** Raw strings written before records existed come back as the string they
 *  are, unless they are also JSON text (`2`, `false`, `null`), which reads as that value. */
export function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/** `value` as JSON text, for an adapter that stores JSON. A `bigint`, which `JSON.stringify` throws on, is written as
 *  its decimal digits, and a value JSON has no text for as `null`; {@link jsonLossWarner} warns about it as about anything else JSON changes. */
export function toJson(value: unknown): string {
  return JSON.stringify(value, bigintAsDigits) ?? 'null';
}

/** Whether a store keeping what JSON keeps holds `a` and `b` alike: the same JSON text, keys in the order written, a
 *  `bigint` as {@link toJson} writes it. A value JSON cannot write, such as one holding a cycle, is alike only to
 *  itself. Top-level `undefined` represents deletion. Key order counts: a read back from storage keeps the order it was written in. */
export function sameStored(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === undefined || b === undefined) return false;
  try {
    return toJson(a) === toJson(b);
  } catch {
    return false;
  }
}

const bigintAsDigits = (_: string, v: unknown): unknown => (typeof v === 'bigint' ? v.toString() : v);

/** Warns when an adapter that stores JSON writes a value JSON would change. */
export interface JsonLossWarner {
  /** Call before writing `value` under `key`, `undefined` for a delete, and what it returns once the write landed:
   *  that warns, once about a key, and again only after the key held nothing or a value JSON keeps. `held` answers
   *  whether the store holds a key now; it is asked only about keys already warned about, when `value` loses data. */
  writing(key: string, value: unknown, held: (key: string) => boolean): () => void;
}

export function jsonLossWarner(substrate: string): JsonLossWarner {
  // Keys warned about, less those this page has since deleted or written whole. Others may remove one unheard, so each
  // new warning first drops every key the store no longer holds, which bounds the set by the store.
  const warned = new Set<string>();
  return {
    writing: (key, value, held) => {
      const loses = value !== undefined && !isJsonSafe(value);
      const known = loses && warned.has(key) && held(key);
      if (loses && !known) for (const other of [...warned]) if (!held(other)) warned.delete(other);
      return () => {
        if (!loses) warned.delete(key);
        if (!loses || known) return;
        warned.add(key);
        console.warn(
          `[storage] "${key}" holds a value JSON cannot keep exactly; ${substrate} stores what JSON keeps. Use IndexedDB for binary or non-JSON state.`,
        );
      };
    },
  };
}

/** Whether `JSON.stringify` would keep `value` exactly. An object key holding
 *  `undefined` counts as kept: JSON drops the key, and reading back an absent
 *  key yields the same `undefined`. JSON writes `-0` as `0` and an array's hole as `null`. Shared references and cycles are unsafe. */
export function isJsonSafe(value: unknown, seen: Set<object> = new Set()): boolean {
  if (value === null) return true;
  switch (typeof value) {
    case 'string':
    case 'boolean':
      return true;
    case 'number':
      return Number.isFinite(value) && !Object.is(value, -0);
    case 'object': {
      if (seen.has(value)) return false;
      seen.add(value);
      return (
        !hasSkippedKey(value) &&
        (Array.isArray(value)
          ? isDenseList(value) && value.every((v) => isJsonSafe(v, seen))
          : isPlainObject(value) && Object.values(value).every((v) => v === undefined || isJsonSafe(v, seen)))
      );
    }
    default:
      return false;
  }
}

/** Whether `value` has an own key `JSON.stringify` skips: a symbol, or one that is not enumerable. */
function hasSkippedKey(value: object): boolean {
  return Reflect.ownKeys(value).some(
    (k) =>
      typeof k === 'symbol' ||
      (!Object.prototype.propertyIsEnumerable.call(value, k) && !(k === 'length' && Array.isArray(value))),
  );
}

/** Every index of `list` held, and no other key beside them. */
function isDenseList(list: unknown[]): boolean {
  const keys = Object.keys(list);
  return keys.length === list.length && keys.every((k, i) => k === String(i));
}
