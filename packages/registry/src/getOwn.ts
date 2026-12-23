/** `record[key]` when `record` holds `key` itself, else `undefined`, as it is for no record at all: a key read from
 *  outside may name an `Object.prototype` member (`constructor`, `toString`), which a bare read finds on the
 *  prototype. */
export function getOwn<V>(record: Readonly<Record<string, V>> | null | undefined, key: string): V | undefined;
export function getOwn<V>(record: Readonly<Record<PropertyKey, V>> | null | undefined, key: PropertyKey): V | undefined;
export function getOwn<V>(record: Readonly<Record<PropertyKey, V>> | null | undefined, key: PropertyKey): V | undefined {
  return record != null && Object.hasOwn(record, key) ? record[key] : undefined;
}

/** The numbers that name the string keys in `K`: `0` for `'0'`, and none for `'01'`, which no number spells. */
export type NumericKey<K> =
  K extends string
    ? string extends K ? number
      : K extends 'NaN' | 'Infinity' | '-Infinity' ? number
      : K extends `${infer N extends number}` ? number extends N ? never : N
      : never
    : never;

/** Tests for an own property and narrows the probe to keys in its runtime form.
 *  A numeric key and its canonical string spelling name the same property. */
export function hasOwnKey<T extends object>(
  table: T,
  key: PropertyKey,
): key is keyof T | `${Extract<keyof T, number>}` | NumericKey<keyof T> {
  return Object.hasOwn(table, key);
}
