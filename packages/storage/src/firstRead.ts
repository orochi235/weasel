import { after } from '@weasel-js/registry';
import { isStorageAbsent } from './absent';
import { createBackoff } from './backoff';
import { reportError } from './reportError';
import type { StorageAdapter, StorageChange } from './types';

/** A record cache's first read of storage, tried again on a backoff until it lands. */
export interface FirstRead {
  /** True until a read lands. */
  unread(): boolean;
  /** Try now, ahead of the backoff. Resolves whether the records have been read. */
  read(): Promise<boolean>;
  /** `read` for storage that lists without waiting. A throw is a failed read, tried again as any other. */
  readNow(list: (prefix: string) => StorageChange[]): void;
  /** Take what the cache's subscription heard while the records are being read, to read back once they are; false
   *  when no read is under way, and the change is the cache's to apply. */
  hear(changes: StorageChange[]): boolean;
  /** Resolves once a read lands; at once when the cache started read. Until then a Node process is kept running to try
   *  again, but not for a caller that `isIdle`. */
  whenRead(options?: { isIdle?: boolean }): Promise<void>;
  /** Say that something now waits on a read, as `hasWaiting` answers: a retry under way keeps a Node process running. */
  awaited(): void;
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
  /** Whether a write waits for the read to land. */
  hasWaiting(): boolean;
  /** False once the cache is closed or has stopped writing: no read is tried, and none lands. */
  live(): boolean;
  /** Start the cache's one subscription to other writers, which outlives the read that lands. */
  listen(): void;
  /** End that subscription, for a read that did not land. */
  unlisten(): void;
  /** Take the records a read listed. */
  take(records: StorageChange[]): void;
  /** Read these keys back from storage: each was heard changing too late to order against its record. */
  readBack(keys: string[]): void;
}

export function createFirstRead(opts: FirstReadOptions): FirstRead {
  const { storage, prefix, retryMs, retryMaxMs } = opts;
  let unread = opts.startUnread;
  let isAwaited = false;
  const retry = createRetry(() => void read(), () => isAwaited || opts.hasWaiting());
  // The keys heard changing since the attempt under way began, null with none under way. A notice's value cannot be
  // ordered against what the attempt reads, so only its key is kept.
  let heard: Set<string> | null = null;
  const waits = createBackoff(retryMs === false ? 0 : retryMs, retryMaxMs);
  let reading: Promise<boolean> | null = null;
  let warned = false;
  let landed = (): void => {};
  const hasRead = new Promise<void>((resolve) => {
    if (opts.startUnread) landed = resolve;
    else resolve();
  });

  const failed = (error: unknown): void => {
    if (!warned) {
      warned = true;
      console.warn(
        `[storage] could not read "${prefix}"; opening empty and holding writes until a read lands`,
        error,
      );
    }
    // No wait brings storage that does not exist here into being; an explicit `read()` still tries.
    if (retryMs === false || !opts.live() || isStorageAbsent(error)) return;
    retry.start(waits.next());
  };

  /** Listen before listing, so a change landing between the two is not lost. */
  function begin(): Set<string> {
    retry.cancel();
    heard = new Set();
    opts.listen();
    return heard;
  }

  function abandon(): void {
    heard = null;
    opts.unlisten();
  }

  function land(records: StorageChange[]): void {
    unread = false;
    try {
      opts.take(records);
    } catch (error) {
      // The records were read, whatever taking them threw: the cache hears other writers and answers `whenRead`.
      reportError(error);
    }
    const late = [...(heard ?? [])];
    heard = null;
    opts.readBack(late);
    landed();
  }

  async function attempt(): Promise<boolean> {
    let records: StorageChange[];
    try {
      const during = begin();
      records = await readHeard(opts, await storage.list(prefix), during);
    } catch (error) {
      abandon();
      failed(error);
      return false;
    }
    if (!opts.live()) {
      abandon();
      return false;
    }
    land(records);
    return true;
  }

  function readNow(list: (prefix: string) => StorageChange[]): void {
    let records: StorageChange[];
    try {
      begin();
      records = list(prefix);
    } catch (error) {
      abandon();
      failed(error);
      return;
    }
    land(records);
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
    readNow,
    hear: (changes) => {
      if (!heard) return false;
      for (const [key] of changes) if (key.startsWith(prefix)) heard.add(key);
      return true;
    },
    whenRead: ({ isIdle = false } = {}) => {
      if (!isIdle && unread && !isAwaited) {
        isAwaited = true;
        retry.recheck();
      }
      return hasRead;
    },
    awaited: retry.recheck,
    stopRetrying: retry.cancel,
  };
}

/** The timer of the next try, `run`. A Node process with nothing else to do ends before then, unless one `isNeeded`, which is
 *  asked as it starts and at each `recheck`. */
function createRetry(run: () => void, isNeeded: () => boolean) {
  let next: { due: number; cancel: () => void } | null = null;
  const cancel = (): void => {
    next?.cancel();
    next = null;
  };
  const start = (ms: number, due = Date.now() + ms): void => {
    next = {
      due,
      cancel: after(ms, () => {
        next = null;
        run();
      }, isNeeded()),
    };
  };
  const recheck = (): void => {
    if (!next) return;
    const { due } = next;
    cancel();
    start(Math.max(0, due - Date.now()), due);
  };
  return { start, cancel, recheck };
}

/** `listed`, with each key heard changing while it was listed read again from storage. A key heard again during that
 *  read is read once more, a few times at most. */
async function readHeard(
  { storage, live }: Pick<FirstReadOptions, 'storage' | 'live'>,
  listed: StorageChange[],
  during: Set<string>,
): Promise<StorageChange[]> {
  const records = new Map(listed);
  for (let round = 0; round < 3 && during.size > 0 && live(); round++) {
    const keys = [...during];
    during.clear();
    const values = await Promise.all(keys.map((key) => (live() ? storage.get(key) : undefined)));
    for (const [i, key] of keys.entries()) records.set(key, values[i]);
  }
  return [...records];
}
