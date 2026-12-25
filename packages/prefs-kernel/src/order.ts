/**
 * `keys` in the order `stored` gives. A stored key that no longer exists is
 * dropped. A key the store lacks goes at its place in `keys` (`schema`, held
 * to the end of the list) or last (`end`), in the order `keys` has them.
 *
 * Given `keyOf`, it orders items by the key of each. Items sharing a key are
 * all kept: a stored key puts them together, in the order `items` has them, and
 * ones the store lacks each keep a place of their own. A schema position inside a stored bucket goes after it.
 */
export function resolveOrder(
  keys: readonly string[],
  stored: readonly string[] | undefined,
  missing: 'schema' | 'end',
): string[];
export function resolveOrder<T>(
  items: readonly T[],
  stored: readonly string[] | undefined,
  missing: 'schema' | 'end',
  keyOf: (item: T) => string,
): T[];
export function resolveOrder<T>(
  items: readonly T[],
  stored: readonly string[] | undefined,
  missing: 'schema' | 'end',
  keyOf: (item: T) => string = String,
): T[] {
  const named = new Map<string, T[]>(stored?.map((key) => [key, []]));
  const rest: { item: T; index: number }[] = [];
  items.forEach((item, index) => {
    const together = named.get(keyOf(item));
    if (together) together.push(item);
    else rest.push({ item, index });
  });
  const buckets = named.values();
  if (missing === 'end') return [...buckets].flat().concat(rest.map(({ item }) => item));
  const out: T[] = [];
  let bucket = buckets.next();
  for (const { item, index } of rest) {
    while (out.length < index && !bucket.done) {
      for (const member of bucket.value) out.push(member);
      bucket = buckets.next();
    }
    out.push(item);
  }
  while (!bucket.done) {
    for (const member of bucket.value) out.push(member);
    bucket = buckets.next();
  }
  return out;
}
