/**
 * Which anchor or handle object each one geom's own edits copy was copied from, so a tracked
 * edit can follow a copy where its place alone would not say which it is.
 */

const sources = new WeakMap<object, object>();

/** `copy`, recorded as a copy of `source`. */
export function copyOf<T extends object>(copy: T, source: object): T {
  sources.set(copy, source);
  return copy;
}

/** What `map` holds for `key`, or for the nearest object it was copied from that `map` holds. */
export function getThroughCopies<K extends object, V>(map: ReadonlyMap<K, V>, key: K): V | undefined {
  for (let at: object | undefined = key; at; at = sources.get(at)) {
    const value = map.get(at as K);
    if (value !== undefined) return value;
  }
  return undefined;
}
