import type { Leans } from './extensionLeans';
import type { Reflectable, ReflectedEntry, Reflection } from './reflectable';

const NONE: readonly never[] = Object.freeze([]);

/** Every id a registry resolves: what its parent does, less the ids it answers for itself, then its own. */
function merged<V>(store: Reflectable<V>, parent: Reflection<V> | null, leans: Leans<V> | null): ReflectedEntry<V>[] {
  const holds = leans?.all();
  const inherited = (parent?.entries() ?? NONE).filter((entry) => !store.has(entry.key) || holds?.has(entry.key));
  if (!leans || !holds?.size) return [...inherited, ...store.entries()];
  const listed = new Set(inherited.map((entry) => entry.key));
  /** Whether the child still answers for a held id itself, the parent having dropped it. */
  const dropped = (key: string): boolean => !listed.has(key) && leans.isLive(key, holds.get(key)!);
  const all = [...inherited, ...store.entries().filter((entry) => !holds.has(entry.key) || dropped(entry.key))];
  for (const [key, lean] of holds) {
    if (store.has(key) || !dropped(key)) continue;
    const live = (lean.live ??= Object.freeze({ value: lean.value, source: lean.source }));
    all.push(Object.freeze({ key, live, value: live.value, source: live.source, shadowed: NONE }));
  }
  return all;
}

/** A reader of {@link merged}, in the order each id was first registered: one frozen array until `getVersion` moves. */
export function createEntryReader<V>({ store, parent, leans, getVersion, refreshOrder, orderOf }: {
  store: Reflectable<V>; parent: Reflection<V> | null; leans: Leans<V> | null;
  getVersion(): number; refreshOrder(): void; orderOf: ((id: string) => number | undefined) | undefined;
}): () => readonly ReflectedEntry<V>[] {
  // Held weakly: nothing tells a registry without listeners that its parent dropped an entry, and a reader that no
  // longer has the array cannot tell a rebuilt one from it.
  let cached: { version: number; entries: WeakRef<readonly ReflectedEntry<V>[]> } | null = null;
  return () => {
    const version = getVersion();
    const known = cached?.version === version ? cached.entries.deref() : undefined;
    if (known) return known;
    refreshOrder();
    const all = merged(store, parent, leans);
    if (orderOf) all.sort((a, b) => (orderOf(a.key) ?? 0) - (orderOf(b.key) ?? 0));
    const entries = Object.freeze(all);
    cached = { version, entries: new WeakRef(entries) };
    return entries;
  };
}
