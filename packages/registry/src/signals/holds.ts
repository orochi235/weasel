/** Keys kept while anyone holds them. See {@link createHolds}. */
export interface Holds<K> {
  /** Hold `key`. Returns this hold's release; a second call of it does nothing. */
  hold(key: K): () => void;
  has(key: K): boolean;
  /** Every key held, in the order each was first held. */
  keys(): IterableIterator<K>;
  readonly size: number;
}

/**
 * Keeps each key while at least one hold of it stands, so owners sharing a key release only their own hold. A key is
 * held strongly: one in use by definition.
 *
 * `begin` runs on a key's first hold, and what it returns runs when the last one is released. The key already reads
 * as held while `begin` runs, and as let go while its return does. A `begin` that throws leaves the key unheld.
 */
export function createHolds<K>(begin?: (key: K) => void | (() => void)): Holds<K> {
  interface Held { count: number; end: void | (() => void) }
  const held = new Map<K, Held>();
  return {
    hold(key) {
      let entry = held.get(key);
      if (entry) entry.count += 1;
      else {
        entry = { count: 1, end: undefined };
        held.set(key, entry);
        try {
          entry.end = begin?.(key);
        } catch (err) {
          held.delete(key);
          throw err;
        }
      }
      const mine = entry;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        mine.count -= 1;
        // A hold taken inside a `begin` that threw outlives its entry, whose key may be held anew since.
        if (mine.count > 0 || held.get(key) !== mine) return;
        held.delete(key);
        mine.end?.();
      };
    },
    has: (key) => held.has(key),
    keys: () => held.keys(),
    get size() {
      return held.size;
    },
  };
}
