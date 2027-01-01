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

/** Whether a miss on a table keyed by `K` may rule a type out of the probe: not where `K` is a broad `string`, `number` or
 *  `symbol`, which a missed probe of that type can still be, nor where it spells a number no literal type names. */
export type NarrowsBy<K> =
  string extends K ? false
    : number extends K ? false
    : symbol extends K ? false
    : [Extract<K, 'NaN' | 'Infinity' | '-Infinity'>] extends [never] ? true
    : false;

/** Whether all keys are required and their runtime spellings permit narrowing. */
export type NarrowsOwnKey<T extends object> = NarrowsBy<keyof T> extends true
  ? [T] extends [Required<T>] ? true : false
  : false;

/** Tests for an own property. On a table of literal keys it narrows the probe to those keys in their runtime form, a
 *  numeric key and its canonical string spelling naming the same property. Optional keys, broad keys,
 *  `NaN`, and infinities make a miss inconclusive, so those tables get a plain boolean. */
export function hasOwnKey<T extends object>(table: T & (NarrowsOwnKey<T> extends true ? never : unknown), key: PropertyKey): boolean;
export function hasOwnKey<T extends object>(
  table: T,
  key: PropertyKey,
): key is keyof T | `${Extract<keyof T, number>}` | NumericKey<keyof T>;
export function hasOwnKey(table: object, key: PropertyKey): boolean {
  return Object.hasOwn(table, key);
}
