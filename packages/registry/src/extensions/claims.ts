import { createReflectable, type Registrant } from './reflectable';
import { createSnapshotValues } from '../values/snapshotValues';

/** One owner's place in a {@link Claims}. Every call after `release` does nothing. */
export interface Claim<T> {
  /** Change this owner's value where it stands. The value it already has changes nothing. */
  set(value: T): void;
  /** Make this owner the newest. */
  raise(): void;
  /** Leave. Uncovers the owner beneath when this one was the newest. */
  release(): void;
}

/** One slot several owners claim, the newest of them holding it. See {@link createClaims}. */
export interface Claims<T> {
  claim(value: T): Claim<T>;
  /** The newest owner's value, or undefined with no owner. */
  current(): T | undefined;
  /** Every owner's value, oldest first: the same frozen array until a change. */
  all(): readonly T[];
  /** Called after every change. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}

const KEY = 'claim';

/**
 * A slot several owners hold at once, showing the newest one's value: the tools of whichever canvas mounted last, the
 * scope of whichever dialog opened last. An owner leaving uncovers the one beneath, and one changing its value keeps its
 * place. Two owners claiming one value are two owners.
 *
 * `current`, `all` and `subscribe` are shaped for `useSyncExternalStore`. A component holds a claim while mounted
 * through `useClaim` (`@weasel-js/react`).
 */
export function createClaims<T>(): Claims<T> {
  const store = createReflectable<T>({ layered: true });
  const valuesOf = createSnapshotValues<T>();
  return {
    claim(value) {
      let mine: Registrant<T> | undefined;
      const put = (next: T): void => {
        store.push(KEY, next);
        mine = store.stack(KEY).at(-1);
      };
      // Inside a batch, so `mine` is set before a listener can reach this claim.
      store.batch(() => put(value));
      return {
        set(next) {
          if (mine && !Object.is(mine.value, next)) store.batch(() => { mine = store.replace(KEY, mine!, next); });
        },
        raise() {
          const held = mine;
          if (!held || store.stack(KEY).at(-1) === held) return;
          store.batch(() => {
            store.release(KEY, held);
            put(held.value);
          });
        },
        release() {
          const held = mine;
          mine = undefined;
          if (held) store.release(KEY, held);
        },
      };
    },
    current: () => store.get(KEY),
    all: () => valuesOf(store.stack(KEY)),
    subscribe: store.subscribe,
  };
}
