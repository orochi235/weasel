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
  drained?(): void;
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

interface PendingWrite {
  value: unknown;
  outcome: 'pending' | 'landed' | 'failed' | 'discarded';
}

export function createWriteQueue(options: WriteQueueOptions): WriteQueue {
  const { storage, prefix, debounceMs, maxWaitMs, retryMs, retryMaxMs, writable, closed, stopped, settled } = options;
  const { queued, inFlight, add, release, take, writesToSettle } = createWriteState(settled);
  const backoff = createBackoff(retryMs === false ? 0 : retryMs, retryMaxMs);
  const stopRetrying = backoff.stop;
  let warned = false;
  let sending: Promise<void> | null = null;

  let closingBatch: Promise<void> | undefined;
  const timer = createSendTimer(debounceMs, maxWaitMs, () => {
    if (!closed()) void flush();
  });

  // One batch is on its way at a time, unless `now`. A rejected write is back in the queue
  // before the next batch is taken, so a newer write to its record stands.
  function flush(now = false): Promise<boolean> {
    timer.stop();
    // A batch sent now leaves in this tick, which a flush on `pagehide` depends on. `StorageAdapter` lands writes in
    // the order they were made, so it still lands after the batch already on its way.
    const covered = !now && queued.size === 0 ? writesToSettle() : [...queued.values()];
    const ahead = sending;
    const mine = ahead && !now ? ahead.then(send) : send();
    track(ahead && now ? Promise.all([ahead, mine]).then(() => {}) : mine);
    return mine.then(async () => {
      if (covered.some((entry) => entry.outcome === 'pending')) await closingBatch;
      return covered.every((entry) => entry.outcome === 'landed');
    });
  }

  function track(batch: Promise<void>): void {
    sending = batch;
    void batch.finally(() => {
      if (sending !== batch) return;
      sending = null;
      if (queued.size === 0 && !closed()) options.drained?.();
    });
  }

  async function write(name: string, entry: PendingWrite): Promise<void> {
    const key = prefix + name;
    try {
      if (entry.value === DELETED) await storage.delete(key);
      else await storage.set(key, entry.value);
      entry.outcome = 'landed';
    } catch (error) {
      if (!warned) {
        warned = true;
        console.warn(`[storage] could not write "${key}"; trying again`, error);
      }
      entry.outcome = 'failed';
      // A write queued or sent since is newer, and stands. One that fails once the cache is closing is never sent
      // again, but stays queued so the cache still says it did not land.
      if (!queued.has(name) && inFlight.get(name)?.newest === entry && !stopped()) {
        queued.set(name, entry);
      }
    } finally {
      release(name);
    }
  }

  async function send(): Promise<void> {
    if (queued.size === 0 || !writable() || closed()) return;
    stopRetrying();
    await deliver(take());
  }

  async function deliver(batch: [string, PendingWrite][]): Promise<void> {
    await Promise.all(batch.map(([name, entry]) => write(name, entry)));
    if (batch.every(([, entry]) => entry.outcome === 'landed')) {
      warned = false;
      backoff.reset();
    } else retry();
  }

  async function close(): Promise<boolean> {
    timer.stop();
    stopRetrying();
    const covered = writesToSettle();
    const batch = writable() ? take() : [];
    const ahead = sending;
    const sendClosing = () => finishClosingBatch(batch, stopped, release, deliver);
    closingBatch = ahead ? ahead.then(sendClosing) : sendClosing();
    track(closingBatch);
    await closingBatch;
    return covered.every((entry) => entry.outcome === 'landed');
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
    add,
    schedule: () => {
      if (writable() && !closed()) timer.schedule();
    },
    flush,
    stopRetrying,
    close,
    discard: () => {
      for (const entry of queued.values()) entry.outcome = 'discarded';
      queued.clear();
      timer.stop();
      stopRetrying();
    },
  };
}

async function finishClosingBatch(
  batch: [string, PendingWrite][],
  stopped: () => boolean,
  release: (name: string) => void,
  deliver: (batch: [string, PendingWrite][]) => Promise<void>,
): Promise<void> {
  if (batch.length === 0) return;
  if (!stopped()) return deliver(batch);
  for (const [name, entry] of batch) {
    entry.outcome = 'discarded';
    release(name);
  }
}

function createSendTimer(debounceMs: number, maxWaitMs: number, send: () => void) {
  let cancel: (() => void) | undefined;
  let firstQueuedAt: number | undefined;
  return {
    schedule: () => {
      const now = Date.now();
      firstQueuedAt ??= now;
      cancel?.();
      const wait = Math.max(0, Math.min(debounceMs, firstQueuedAt + maxWaitMs - now));
      cancel = after(wait, send);
    },
    stop: () => {
      cancel?.();
      cancel = undefined;
      firstQueuedAt = undefined;
    },
  };
}

function createWriteState(settled: WriteQueueOptions['settled']) {
  const queued = new Map<string, PendingWrite>();
  const inFlight = new Map<string, { count: number; newest: PendingWrite }>();

  function release(name: string): void {
    const flight = inFlight.get(name);
    if (flight && --flight.count === 0) {
      inFlight.delete(name);
      settled?.(name);
    }
  }

  function take(): [string, PendingWrite][] {
    const batch = [...queued];
    for (const [name, newest] of batch) {
      inFlight.set(name, { count: (inFlight.get(name)?.count ?? 0) + 1, newest });
    }
    queued.clear();
    return batch;
  }

  function writesToSettle(): PendingWrite[] {
    const covered = new Map([...inFlight].map(([name, { newest }]) => [name, newest]));
    for (const [name, entry] of queued) covered.set(name, entry);
    return [...covered.values()];
  }

  function add(name: string, value: unknown): void {
    const waiting = queued.get(name);
    if (waiting?.outcome === 'pending') waiting.value = value;
    else queued.set(name, { value, outcome: 'pending' });
  }


  return { queued, inFlight, add, release, take, writesToSettle };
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
