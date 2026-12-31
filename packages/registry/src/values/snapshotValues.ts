export function createSnapshotValues<V>(): (from: readonly { readonly value: V }[]) => readonly V[] {
  const cache = new WeakMap<readonly { readonly value: V }[], readonly V[]>();
  return (from) => {
    let values = cache.get(from);
    if (!values) {
      values = Object.freeze(from.map((entry) => entry.value));
      cache.set(from, values);
    }
    return values;
  };
}
