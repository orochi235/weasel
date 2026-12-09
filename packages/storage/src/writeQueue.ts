import { after } from '@weasel-js/registry';
import type { StorageAdapter } from './types';

/** What the queue holds for a record to delete. */
export const DELETED = Symbol('deleted');

/** What a write queue reads from the cache it writes for. */
export interface WriteQueueOptions {
  storage: StorageAdapter;
  prefix: string;
  debounceMs: number;
  maxWaitMs: number;
  retryMs: number | false;
  retryMaxMs: number;
  /** Whether a batch may leave now. */
  writable(): boolean;
  closed(): boolean;
  stopped(): boolean;
  /** Called when the last write to `name` on its way to storage has landed or failed. */
  settled?(name: string): void;
}

/** A cache's writes on their way to storage: the newest per record, sent on a
 *  debounce, and sent again on a backoff when storage rejects one. */
export interface WriteQueue {
  /** How many records have a write waiting to leave. */
  readonly size: number;
  /** Whether a write is waiting to leave or a batch is on its way. */
  readonly busy: boolean;
  /** Whether a write to `name` is waiting to leave. */
  has(name: string): boolean;
  /** Whether a write to `name` is waiting or on its way. */
  owns(name: string): boolean;
  /** Queue `value` for `name`, replacing a write still waiting. */
  add(name: string, value: unknown): void;
  /** Send what is queued after the debounce. */
  schedule(): void;
  /** Send what is queued now, after any batch on its way, or beside it with `now`, for a page about to go away.
   *  Resolves as `RecordCache.flush` does. */
  flush(now?: boolean): Promise<boolean>;
  /** Stop sending rejected writes again on a timer. */
  stopRetrying(): void;
  /** For a cache that has begun to close: take what is queued now and send it after any batch on its way, stop both
   *  timers, and resolve as `flush` does. Anything queued after is left for `closed()` to refuse. */
  close(): Promise<boolean>;
  /** Drop every queued write and every timer. */
  discard(): void;
}

export function createWriteQueue(options: WriteQueueOptions): WriteQueue {
  const { storage, prefix, debounceMs, maxWaitMs, retryMs, retryMaxMs, writable, closed, stopped, settled } = options;
  const queued = new Map<string, unknown>();
  // Each name's writes on their way to storage: how many, and the newest, so an older one failing is not queued again.
  const inFlight = new Map<string, { count: number; newest: symbol }>();
  let cancelSend: (() => void) | null = null;
  let firstQueuedAt: number | null = null;
  const backoff = createBackoff(retryMs === false ? 0 : retryMs, retryMaxMs);
  const stopRetrying = backoff.stop;
  let warned = false;
  let sending: Promise<boolean> | null = null;

  const schedule = (): void => {
    if (!writable() || closed()) return;
    const now = Date.now();
    firstQueuedAt ??= now;
    cancelSend?.();
    const wait = Math.max(0, Math.min(debounceMs, firstQueuedAt + maxWaitMs - now));
    cancelSend = after(wait, () => {
      cancelSend = null;
      if (!closed()) void flush();
    });
  };

  // One batch is on its way at a time, unless `now`. A rejected write is back in the queue
  // before the next batch is taken, so a newer write to its record stands.
  function flush(now = false): Promise<boolean> {
    cancelSend?.();
    cancelSend = null;
    firstQueuedAt = null;
    // A batch sent now leaves in this tick, which a flush on `pagehide` depends on. `StorageAdapter` lands writes in
    // the order they were made, so it still lands after the batch already on its way.
    const ahead = sending;
    const mine = ahead && !now ? ahead.then(send) : send();
    sending = ahead && now ? Promise.all([ahead, mine]).then(([, sent]) => sent) : mine;
    const current = sending;
    void current.finally(() => {
      if (sending === current) sending = null;
    });
    return mine;
  }

  async function write(name: string, value: unknown, id: symbol): Promise<boolean> {
    const key = prefix + name;
    try {
      if (value === DELETED) await storage.delete(key);
      else await storage.set(key, value);
      return true;
    } catch (error) {
      if (!warned) {
        warned = true;
        console.warn(`[storage] could not write "${key}"; trying again`, error);
      }
      // A write queued or sent since is newer, and stands.
      if (!queued.has(name) && inFlight.get(name)?.newest === id && !stopped()) queued.set(name, value);
      return false;
    } finally {
      const flight = inFlight.get(name);
      if (flight && --flight.count === 0) {
        inFlight.delete(name);
        settled?.(name);
      }
    }
  }

  /** Everything queued, moved onto its way to storage. */
  function take(): [name: string, value: unknown, id: symbol][] {
    const batch = [...queued].map(([name, value]): [string, unknown, symbol] => {
      const newest = Symbol(name);
      inFlight.set(name, { count: (inFlight.get(name)?.count ?? 0) + 1, newest });
      return [name, value, newest];
    });
    queued.clear();
    return batch;
  }

  async function send(): Promise<boolean> {
    if (queued.size === 0) return true;
    if (!writable() || closed()) return false;
    stopRetrying();
    return deliver(take());
  }

  async function deliver(batch: [name: string, value: unknown, id: symbol][]): Promise<boolean> {
    const landed = await Promise.all(batch.map(([name, value, id]) => write(name, value, id)));
    if (landed.every(Boolean)) {
      warned = false;
      backoff.reset();
      return true;
    }
    retry();
    return false;
  }

  function retry(): void {
    stopRetrying();
    if (retryMs === false || closed() || stopped() || queued.size === 0) return;
    backoff.start(() => void flush());
  }

  return {
    get size() {
      return queued.size;
    },
    get busy() {
      return queued.size > 0 || sending !== null;
    },
    has: (name) => queued.has(name),
    owns: (name) => queued.has(name) || inFlight.has(name),
    add: (name, value) => {
      queued.set(name, value);
    },
    schedule,
    flush,
    stopRetrying,
    close: () => {
      cancelSend?.();
      cancelSend = null;
      firstQueuedAt = null;
      stopRetrying();
      if (queued.size === 0) return sending ?? Promise.resolve(true);
      if (!writable()) return Promise.resolve(false);
      const batch = take();
      const ahead = sending;
      const mine = ahead ? ahead.then(async (landed) => (await deliver(batch)) && landed) : deliver(batch);
      sending = mine;
      void mine.finally(() => {
        if (sending === mine) sending = null;
      });
      return mine;
    },
    discard: () => {
      queued.clear();
      cancelSend?.();
      cancelSend = null;
      stopRetrying();
    },
  };
}

/** A timer whose wait doubles, up to `maxMs`, each time it starts, and goes back to `firstMs` on `reset`. */
function createBackoff(firstMs: number, maxMs: number): { start(fn: () => void): void; stop(): void; reset(): void } {
  let wait = firstMs;
  let cancel: (() => void) | null = null;
  const stop = (): void => {
    cancel?.();
    cancel = null;
  };
  return {
    start: (fn) => {
      stop();
      cancel = after(wait, () => {
        cancel = null;
        fn();
      });
      wait = Math.min(wait * 2, maxMs);
    },
    stop,
    reset: () => {
      wait = firstMs;
    },
  };
}
