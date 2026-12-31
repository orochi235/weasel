import { createEmitter } from '../signals/emitter';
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

/** Whether two lists name the same ids, in order, with the same values and sources. */
function sameEntries<V>(a: readonly ReflectedEntry<V>[], b: readonly ReflectedEntry<V>[]): boolean {
  return a.length === b.length && a.every((entry, i) => entry.key === b[i]!.key && Object.is(entry.value, b[i]!.value) && entry.source === b[i]!.source);
}

/**
 * A child's own ids, answered as its other reads are: a hold through the parent is its own exactly while the hold is live
 * and the parent resolves the id to nothing, whether or not the child has copied it yet, so a listener of the parent
 * that runs before the child settles reads the same as one after. Every other id is the store's.
 *
 * Its version steps when what it answers does, read from the registry's: a parent change it holds nothing of moves
 * nothing, and settling's copy of a value it already answered with brings no second notification.
 */
export function createOwnReflection<V>({ name, store, parent, leans, getVersion, subscribe, orderOf }: {
  name: string; store: Reflectable<V>; parent: Reflection<V>; leans: Leans<V>;
  getVersion(): number; subscribe(listener: () => void): () => void; orderOf(id: string): number | undefined;
}): Reflection<V> {
  const get = (id: string): V | undefined => {
    const lean = leans.get(id);
    if (!lean) return store.get(id);
    return leans.isLive(id, lean) && parent.get(id) === undefined ? lean.value : undefined;
  };
  const read = (): ReflectedEntry<V>[] => {
    const holds = leans.all();
    const stored = new Map(store.entries().map((entry) => [entry.key, entry]));
    const all = [...stored.values()].filter((entry) => !holds.has(entry.key));
    for (const [key, lean] of holds) {
      if (!leans.isLive(key, lean) || parent.get(key) !== undefined) continue;
      const copy = stored.get(key);
      if (copy && Object.is(copy.value, lean.value)) {
        all.push(copy);
        continue;
      }
      const live = (lean.live ??= Object.freeze({ value: lean.value, source: lean.source }));
      all.push(Object.freeze({ key, live, value: live.value, source: live.source, shadowed: NONE }));
    }
    return all.sort((a, b) => (orderOf(a.key) ?? 0) - (orderOf(b.key) ?? 0));
  };
  let version = 0;
  let current: readonly ReflectedEntry<V>[] = Object.freeze(read());
  let readAt = getVersion();
  /** Brings `current` up to the registry, stepping `version` only where the answer changed. */
  const refresh = (): void => {
    const at = getVersion();
    if (at === readAt) return;
    readAt = at;
    const next = read();
    if (sameEntries(next, current)) return;
    current = Object.freeze(next);
    version++;
  };
  const changes = createEmitter();
  let heard = version;
  let off: (() => void) | null = null;
  return {
    name,
    get,
    has: (id) => get(id) !== undefined,
    entries: () => { refresh(); return current; },
    getVersion: () => { refresh(); return version; },
    subscribe(listener) {
      if (changes.size === 0) {
        refresh();
        heard = version;
        off = subscribe(() => {
          refresh();
          if (version === heard) return;
          heard = version;
          changes.emit();
        });
      }
      const unsubscribe = changes.subscribe(listener);
      return () => {
        unsubscribe();
        if (changes.size > 0 || !off) return;
        off();
        off = null;
      };
    },
  };
}
