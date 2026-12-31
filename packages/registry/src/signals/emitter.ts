/** A set of listeners and the one way the kit notifies them. See {@link createEmitter}. */
export interface Emitter<TArgs extends unknown[] = []> {
  /** Add `listener`. One already held is still called once per emit, at its first place, and stays until every
   *  subscription to it has ended. Returns this subscription's unsubscribe. */
  subscribe(listener: (...args: TArgs) => void): () => void;
  /** Call every listener held when the call began. */
  emit(...args: TArgs): void;
  /** How many listeners are held, one subscribed twice counted once. */
  readonly size: number;
}

/** An {@link Emitter} whose listeners can all be dropped at once. */
interface ListenerTable<TArgs extends unknown[]> extends Emitter<TArgs> {
  clear(): void;
}

/** The listener table under both emitters. */
function createListenerTable<TArgs extends unknown[]>(): ListenerTable<TArgs> {
  type Listener = (...args: TArgs) => void;
  /** How many subscriptions keep a listener: also the token a pass and an unsubscribe check against, so a listener
   *  that left and came back is told from the one they knew. */
  interface Holding { count: number }
  const listeners = new Map<Listener, Holding>();
  /** `listeners` as an array, rebuilt only after it changes: an emit walks this one. */
  let held: (readonly [Listener, Holding])[] | null = null;
  return {
    subscribe(listener) {
      let holding = listeners.get(listener);
      if (holding === undefined) {
        holding = { count: 0 };
        listeners.set(listener, holding);
        held = null;
      }
      holding.count += 1;
      const mine = holding;
      let ended = false;
      return () => {
        if (ended) return;
        ended = true;
        mine.count -= 1;
        if (mine.count > 0 || listeners.get(listener) !== mine) return;
        listeners.delete(listener);
        held = null;
      };
    },
    emit(...args) {
      if (listeners.size === 0) return;
      for (const [listener, holding] of (held ??= [...listeners])) {
        if (listeners.get(listener) !== holding) continue;
        try {
          listener(...args);
        } catch (err) {
          console.error('weasel: a subscriber threw', err);
        }
      }
    },
    clear() {
      listeners.clear();
      held = null;
    },
    get size() {
      return listeners.size;
    },
  };
}

/**
 * A subscribe/notify pair with stated semantics, for a store to build on
 * instead of keeping its own listener set:
 *
 * - Every subscription has its own unsubscribe, which ends that one and no
 *   other. Two owners subscribing one function each keep it: it is called once
 *   per emit until both have left.
 * - `emit` walks the listeners held when it began, in subscription order. One
 *   that subscribes during a pass waits for the next; one unsubscribed before
 *   its turn is not called.
 * - A listener that throws does not stop the others, and does not throw into
 *   whatever caused the notify: the error goes to `console.error`.
 */
export function createEmitter<TArgs extends unknown[] = []>(): Emitter<TArgs> {
  const table = createListenerTable<TArgs>();
  return {
    subscribe: table.subscribe,
    emit: table.emit,
    get size() {
      return table.size;
    },
  };
}

/** An {@link Emitter} per key, held only while it has listeners. See {@link createKeyedEmitter}. */
export interface KeyedEmitter<K, TArgs extends unknown[] = []> {
  /** Add `listener` under `key`, as {@link Emitter.subscribe} does. Returns this subscription's unsubscribe, which
   *  forgets the key once it holds no one. */
  subscribe(key: K, listener: (...args: TArgs) => void): () => void;
  /** Call every listener `key` held when the call began, as {@link Emitter.emit} does. */
  emit(key: K, ...args: TArgs): void;
  /** Forget every listener under `key`; one a pass running now has not reached yet is not called. An unsubscribe
   *  from before it touches no later subscription. */
  clear(key: K): void;
  /** How many listeners `key` holds, one subscribed twice counted once. */
  size(key: K): number;
}

/**
 * {@link createEmitter}'s semantics for listeners filed by key: a pass over one key's listeners is
 * a snapshot, a throw is logged rather than stopping the rest, and an unsubscribe — called twice,
 * or after `clear` — removes only its own subscription, never the emitter a later one made.
 */
export function createKeyedEmitter<K, TArgs extends unknown[] = []>(): KeyedEmitter<K, TArgs> {
  const byKey = new Map<K, ListenerTable<TArgs>>();
  return {
    subscribe(key, listener) {
      let held = byKey.get(key);
      if (!held) {
        held = createListenerTable<TArgs>();
        byKey.set(key, held);
      }
      const mine = held;
      const off = mine.subscribe(listener);
      return () => {
        off();
        if (mine.size === 0 && byKey.get(key) === mine) byKey.delete(key);
      };
    },
    emit(key, ...args) {
      byKey.get(key)?.emit(...args);
    },
    clear(key) {
      const held = byKey.get(key);
      if (!held) return;
      byKey.delete(key);
      held.clear();
    },
    size(key) {
      return byKey.get(key)?.size ?? 0;
    },
  };
}
