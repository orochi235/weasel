/**
 * One painter entry per distinct set of options, so registering the same
 * painter twice hands the registry the entry it already holds rather than a
 * second one under the same id, which it refuses.
 */
type Level<T> = { strong: Map<unknown, Level<T>>; weak: WeakMap<object, Level<T>>; held: number; value?: T };

const level = <T>(): Level<T> => ({ strong: new Map(), weak: new WeakMap(), held: 0 });

const isWeak = (key: unknown): key is object => key !== null && (typeof key === 'object' || typeof key === 'function');

/** A memo keyed on a tuple: object keys are held weakly, the rest strongly. Each call holds its
 *  entry until it calls the `release` it is handed; an entry no call holds is dropped, with the
 *  keys that led only to it. */
export function entryMemo<T>(): (keys: readonly unknown[], build: () => T) => { value: T; release: () => void } {
  const root = level<T>();
  return (keys, build) => {
    const path: Level<T>[] = [root];
    for (const key of keys) {
      const at = path[path.length - 1]!;
      let next = isWeak(key) ? at.weak.get(key) : at.strong.get(key);
      if (next === undefined) {
        next = level<T>();
        if (isWeak(key)) at.weak.set(key, next);
        else at.strong.set(key, next);
      }
      path.push(next);
    }
    for (const at of path) at.held++;
    const leaf = path[path.length - 1]!;
    const value = leaf.value ?? build();
    leaf.value = value;
    let released = false;
    const release = (): void => {
      if (released) return;
      released = true;
      for (const at of path) at.held--;
      if (leaf.held === 0) delete leaf.value;
      for (let i = keys.length - 1; i >= 0; i--) {
        if (path[i + 1]!.held > 0) break;
        const key = keys[i];
        if (isWeak(key)) path[i]!.weak.delete(key);
        else path[i]!.strong.delete(key);
      }
    };
    return { value, release };
  };
}
