/** `record[key]` when `record` holds `key` itself, else `undefined`, as it is for no record at all: a key read from
 *  outside may name an `Object.prototype` member (`constructor`, `toString`), which a bare read finds on the
 *  prototype. */
export function getOwn<V>(record: Readonly<Record<string, V>> | null | undefined, key: string): V | undefined {
  return record != null && Object.hasOwn(record, key) ? record[key] : undefined;
}

/** `key in table`, counting only `table`'s own keys, and narrowing `key` to them. A string names a numeric key by
 *  its string form, as JavaScript reads it, so it narrows to that form (`'0'`), never to the number. */
export function hasOwnKey<T extends object>(table: T, key: PropertyKey): key is keyof T | `${Extract<keyof T, number>}` {
  return Object.hasOwn(table, key);
}
