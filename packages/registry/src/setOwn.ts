/** `record[key] = value` as an own property: assignment to `__proto__` would run its setter and change the
 *  prototype instead, and a key read from outside may be that one. */
export function setOwn(record: Record<string, unknown>, key: string, value: unknown): void {
  const own = Object.getOwnPropertyDescriptor(record, key);
  // A sealed record's key cannot be redefined, only written; a non-writable one throws as assignment would.
  Object.defineProperty(record, key, own?.configurable === false
    ? { value }
    : { value, writable: true, enumerable: true, configurable: true });
}
