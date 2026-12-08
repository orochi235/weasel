/**
 * Where `item`, last seen at `index` in a list of `count`, sits in `items` now: found by identity, else at `index`
 * while the list keeps its length (a consumer that copies its items), else null, when it can no longer be told apart.
 */
export function trackedIndex<T>(items: readonly T[], item: T, index: number, count: number): number | null {
  const at = items.indexOf(item);
  if (at !== -1) return at;
  return items.length === count && index < count ? index : null;
}
