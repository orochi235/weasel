import { after } from '@weasel-js/registry';
import type { StorageAdapter, StorageChange } from './types';

/** A record cache's first read of storage, tried again on a backoff until it lands. */
export interface FirstRead {
  /** True until a read lands. */
  unread(): boolean;
  /** Try now, ahead of the backoff. Resolves whether the records have been read. */
  read(): Promise<boolean>;
  /** Report a read made elsewhere that threw, and schedule the next try. */
  failed(error: unknown): void;
  /** Resolves once a read lands; at once when the cache started read. */
  whenRead(): Promise<void>;
  stopRetrying(): void;
}

/** What a first read needs from the cache it reads for. */
export interface FirstReadOptions {
  storage: StorageAdapter;
  prefix: string;
  /** False when the cache opened holding its records. */
  startUnread: boolean;
  retryMs: number | false;
  retryMaxMs: number;
  /** False once the cache is closed or has stopped writing: no read is tried, and none lands. */
  live(): boolean;
  /** Start hearing other writers; called as a read lands, before its records are taken. */
  listen(): void;
  /** Take the records a read listed, each heard changing while listing read back from storage. */
  take(changes: StorageChange[]): void;
}

export function createFirstRead(opts: FirstReadOptions): FirstRead {
  const { storage, prefix, retryMs, retryMaxMs } = opts;
  let unread = opts.startUnread;
  let cancelRetry: (() => void) | null = null;
  // The pending attempt's listener, which buffers what is heard while listing.
  let stopEarly: (() => void) | null = null;
  let retryWait = retryMs === false ? 0 : retryMs;
  let reading: Promise<boolean> | null = null;
  let warned = false;
  let landed = (): void => {};
  const hasRead = new Promise<void>((resolve) => {
    if (opts.startUnread) landed = resolve;
    else resolve();
  });

  const cancelTimer = (): void => {
    cancelRetry?.();
    cancelRetry = null;
  };
  const stopListening = (): void => {
    stopEarly?.();
    stopEarly = null;
  };
  const stopRetrying = (): void => {
    cancelTimer();
    stopListening();
  };

  const failed = (error: unknown): void => {
    if (!warned) {
      warned = true;
      console.warn(
        `[storage] could not read "${prefix}"; opening empty and holding writes until a read lands`,
        error,
      );
    }
    if (retryMs === false || !opts.live()) return;
    cancelRetry = after(retryWait, () => {
      cancelRetry = null;
      void read();
    });
    retryWait = Math.min(retryWait * 2, retryMaxMs);
  };

  async function attempt(): Promise<boolean> {
    cancelTimer();
    // Listen before listing, so a change landing between the two is not lost.
    const early = new Map<string, unknown>();
    let listed: StorageChange[];
    try {
      stopEarly = storage.subscribe?.(prefix, (changes) => {
        for (const [key, value] of changes) early.set(key, value);
      }) ?? null;
      listed = await readHeard(await storage.list(prefix), early);
    } catch (error) {
      stopListening();
      failed(error);
      return false;
    }
    if (!opts.live()) {
      stopListening();
      return false;
    }
    try {
      opts.listen();
    } catch (error) {
      stopListening();
      failed(error);
      return false;
    }
    unread = false;
    stopListening();
    opts.take([...listed, ...early]);
    landed();
    return true;
  }

  /** `listed`, with each key heard changing while it was listed read again from storage: such a change cannot be
   *  ordered against the list. A key heard again during that read is read once more, a few times at most. */
  async function readHeard(listed: StorageChange[], early: Map<string, unknown>): Promise<StorageChange[]> {
    const records = new Map(listed);
    for (let round = 0; round < 3 && early.size > 0 && opts.live(); round++) {
      const keys = [...early.keys()];
      early.clear();
      const values = await Promise.all(keys.map((key) => storage.get(key)));
      for (const [i, key] of keys.entries()) records.set(key, values[i]);
    }
    return [...records];
  }

  function read(): Promise<boolean> {
    if (!unread || !opts.live()) return Promise.resolve(!unread);
    reading ??= attempt().finally(() => {
      reading = null;
    });
    return reading;
  }

  return {
    unread: () => unread,
    read,
    failed,
    whenRead: () => hasRead,
    stopRetrying,
  };
}
