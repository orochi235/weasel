/**
 * One painter entry per distinct set of options, so registering the same
 * painter twice hands the registry the entry it already holds rather than a
 * second one under the same id, which it refuses.
 */
interface Level<T> {
  strong: Map<unknown, Level<T>>;
  weak: WeakMap<object, Level<T>>;
  /** Held tuples that pass through or end here, which keep the level. */
  held: number;
  /** The value of the tuple ending here, and how many calls hold it. */
  entry?: { value: T; holders: number };
}

const level = <T>(): Level<T> => ({ strong: new Map(), weak: new WeakMap(), held: 0 });

const isWeak = (key: unknown): key is object => key !== null && (typeof key === 'object' || typeof key === 'function');

const childOf = <T>(at: Level<T>, key: unknown): Level<T> | undefined => (isWeak(key) ? at.weak.get(key) : at.strong.get(key));

/** The levels `keys` lead through from `root`, created where missing. */
function pathTo<T>(root: Level<T>, keys: readonly unknown[]): Level<T>[] {
  const path = [root];
  for (const key of keys) {
    const at = path[path.length - 1]!;
    let next = childOf(at, key);
    if (next === undefined) {
      next = level<T>();
      if (isWeak(key)) at.weak.set(key, next);
      else at.strong.set(key, next);
    }
    path.push(next);
  }
  return path;
}

function entryAt<T>(root: Level<T>, keys: readonly unknown[]): Level<T>['entry'] {
  let at: Level<T> | undefined = root;
  for (const key of keys) at = at && childOf(at, key);
  return at?.entry;
}

/** A memo keyed on a tuple: object keys are held weakly, the rest strongly. Each call holds its
 *  entry until it calls the `release` it is handed; an entry no call holds is dropped, with the
 *  keys that led only to it. A `build` that throws holds nothing. */
export function entryMemo<T>(): (keys: readonly unknown[], build: () => T) => { value: T; release: () => void } {
  const root = level<T>();
  return (keys, build) => {
    // Built before any level is made or held, so a throw leaves nothing behind.
    const found = entryAt(root, keys) ?? { value: build(), holders: 0 };
    const path = pathTo(root, keys);
    const leaf = path[path.length - 1]!;
    // A build that asked for its own tuple has filled the leaf already.
    const entry = (leaf.entry ??= found);
    entry.holders++;
    for (const at of path) at.held++;
    let released = false;
    const release = (): void => {
      if (released) return;
      released = true;
      if (--entry.holders === 0) delete leaf.entry;
      for (const at of path) at.held--;
      for (let i = keys.length - 1; i >= 0; i--) {
        if (path[i + 1]!.held > 0) break;
        const key = keys[i];
        if (isWeak(key)) path[i]!.weak.delete(key);
        else path[i]!.strong.delete(key);
      }
    };
    return { value: entry.value, release };
  };
}
