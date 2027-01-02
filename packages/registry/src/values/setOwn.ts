/** `record[key] = value` as an own property: assignment to `__proto__` would run its setter and change the
 *  prototype instead, and a key read from outside may be that one. */
export function setOwn(record: Record<string, unknown>, key: PropertyKey, value: unknown): void {
  // Only a key the record lacks can reach an inherited setter, so one it has is assigned and keeps its attributes.
  if (Object.hasOwn(record, key)) (record as Record<PropertyKey, unknown>)[key] = value;
  else Object.defineProperty(record, key, { value, writable: true, enumerable: true, configurable: true });
}
