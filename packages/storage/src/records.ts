import { createEmitter } from '@weasel-js/registry';
import { cloneEqual, cloneEqualNow } from './cloneEqual';
import { createFirstRead, type FirstRead } from './firstRead';
import { createLocalWrites } from './localWrites';
import { onLeave } from './onLeave';
import { createRemote } from './remote';
import type { StorageAdapter, StorageChange, SyncStorageAdapter } from './types';
import { createWriteQueue } from './writeQueue';

/** One record changing, as a cache listener hears it. `value` is `undefined`
 *  for a delete. `local` changes were made through this cache; `remote` ones
 *  came from another writer. */
export interface RecordChange {
  name: string;
  value: unknown;
  origin: 'local' | 'remote';
}

/**
 * Every record under one prefix, held in memory: the only thing that talks to
 * a `StorageAdapter`. Names are keys with the prefix removed.
 *
 * Writes land in memory at once and reach storage on a debounce. The newest
 * write to a record wins: another writer's change to a record with a write
 * still queued here is ignored, since that write lands after it. One heard
 * while a write is already on its way may have landed either side of it, so
 * once the write lands the record is read back from storage, as is one heard
 * for a record this cache wrote within `retryMaxMs`, and at most 30 s, which
 * may predate that write.
 * A write storage rejects stays queued and is sent again on a backoff.
 */
export interface RecordCache {
  readonly prefix: string;
  /** False while writing is off, so nothing here can overwrite the records:
   *  until a first read that failed lands on a later try, and for good once
   *  the opener marks them read-only or the cache begins to close. */
  readonly writable: boolean;
  has(name: string): boolean;
  get(name: string): unknown;
  /** Every record whose name starts with `namePrefix`. */
  entries(namePrefix?: string): [string, unknown][];
  /** `undefined` is no value a record can hold: setting it deletes. */
  set(name: string, value: unknown): void;
  delete(name: string): void;
  /** Whether `a` and `b` are the same as storage keeps them: the adapter's own `sameStored`, else `cloneEqualNow`'s
   *  structured-clone equality. The order of an object's keys counts. Compare a stored value with this, not with JSON. */
  sameStored(a: unknown, b: unknown): boolean;
  subscribe(listener: (changes: RecordChange[]) => void): () => void;
  /** Send queued writes now. Resolves true once every write queued or on its
   *  way when it was called has landed, or a newer one to the same record has;
   *  false when a write threw (it stays queued), writing is off and writes were
   *  queued, or a write was made once the cache had closed or stopped writing
   *  for good, which is never sent. */
  flush(): Promise<boolean>;
  /** Whether a write to `name` is queued or on its way to storage. After a
   *  flush, one the flush sent that is still pending did not land. */
  pending(name: string): boolean;
  /** Try a failed first read again now, ahead of the backoff. Resolves
   *  whether the records have been read. */
  read(): Promise<boolean>;
  /** Resolves once the records have been read: at once for a cache that
   *  opened with them, and when a later read lands for one whose first read
   *  failed. Never resolves for a cache closed or stopped before that. */
  whenRead(): Promise<void>;
  /** Send the writes queued when it is called, then stop hearing other writers and stop retrying. Resolves as `flush`
   *  does. A write made once it is called changes memory only and is never sent, and `writable` reads false. */
  close(): Promise<boolean>;
}

/** The parts of a cache only its opener uses. */
export interface OwnedRecordCache extends RecordCache {
  /** Changes whenever a record held here does, by any writer or `seed`, and before any listener hears of it. No two
   *  caches holding records share one, so what was read from a cache is current while this is the same. */
  readonly revision: number;
  /** Hold these records without writing them back. */
  seed(entries: Iterable<[string, unknown]>): void;
  /** Hear another writer's changes this cache did not take, because its own
   *  write to the record was queued or on its way: each a name and the value
   *  the other writer set, `undefined` for a delete. */
  onOverruled(listener: (changes: [string, unknown][]) => void): () => void;
  /** How many notices of changes the cache has raised, and how many every listener has heard: one raised while another is
   *  being told waits, so a listener is hearing the one after the `told`th. A cache made over another may leave it out. */
  readonly notices?: { readonly raised: number; readonly told: number };
  stopWriting(): void;
  /** A closed cache of its own, holding what this one holds now: a write to either never reaches the other, nor, from
   *  the copy, storage. Its `read` and `whenRead` answer as this one's would had it closed now: a copy of records never
   *  read stays unread. */
  detached(): OwnedRecordCache;
}

/** Options for `openRecords`, and the part of `createRecordCache`'s the two share. */
export interface RecordCacheOptions {
  storage: StorageAdapter;
  prefix: string;
  /** Trailing debounce on writes. Default 300 ms. */
  debounceMs?: number;
  /** The longest a write waits under continuous change. Default 1000 ms. */
  maxWaitMs?: number;
  /** The wait before a failed first read, or a write storage rejected, is
   *  tried again, doubling after each failure. Default 1000 ms; `false` never
   *  tries again on its own, leaving a rejected write for the next flush. */
  retryMs?: number | false;
  /** The longest wait between those tries. Default 30000 ms. */
  retryMaxMs?: number;
}

/** Options for `createRecordCache`. */
export interface CreateRecordCacheOptions extends RecordCacheOptions {
  /** The records the cache opens holding, each a name and its value. Default none. */
  initial?: Iterable<[string, unknown]>;
  /** False opens the cache with writing off for good, and with no listener on the page. Default true. */
  writable?: boolean;
}

/** A cache holding `initial`, with nothing read from storage. */
export function createRecordCache(options: CreateRecordCacheOptions): OwnedRecordCache {
  return buildCache(options, false).cache;
}

/** `startUnread` leaves the cache waiting on a first read, which
 *  `cache.read()` makes, or `readNow` where storage lists without waiting. */
function buildCache(
  options: CreateRecordCacheOptions,
  startUnread: boolean,
  onWritesDrained?: () => void,
): { cache: OwnedRecordCache; readNow: FirstRead['readNow'] } {
  const { storage, prefix } = options;
  const retryMs = options.retryMs ?? 1000;
  const retryMaxMs = options.retryMaxMs ?? 30_000;
  const values = new HeldRecords();
  const held = heldValues(values);
  if (options.initial) held.seed(options.initial);
  const changed = createEmitter<[RecordChange[]]>();
  const { emit: emitChanges, notices } = inOrder(changed.emit);
  const overruledEmitter = createEmitter<[[string, unknown][]]>();
  // Two reasons writing is off. A read landing clears `unread`; nothing
  // clears `stopped`, which is the opener's choice.
  let stopped = !(options.writable ?? true);
  let closed = false;
  const closing = createClosing(async () => {
    firstRead.stopRetrying();
    try {
      return await queue.close();
    } finally {
      closed = true;
      detach();
    }
  });
  const firstRead = createFirstRead({
    storage,
    prefix,
    startUnread,
    retryMs,
    retryMaxMs,
    live: () => !closing.began() && !stopped,
    listen: () => subscription.start(),
    unlisten: () => subscription.stop(),
    take: (records) => {
      // Skips every name with a write queued while unread, so those win.
      remote.apply(records);
      if (queue.size > 0) queue.schedule();
    },
    readBack: (keys) => remote.readBack(keys),
  });
  const writable = (): boolean => !firstRead.unread() && !stopped;

  const queue = createWriteQueue({
    storage,
    prefix,
    debounceMs: options.debounceMs ?? 300,
    maxWaitMs: options.maxWaitMs ?? 1000,
    retryMs,
    retryMaxMs,
    writable,
    closed: closing.began,
    stopped: () => stopped,
    settled: (name) => remote.settled(name),
    drained: onWritesDrained,
  });

  const sameNow = storage.sameStored?.bind(storage) ?? cloneEqualNow;
  const remote = createRemote({
    prefix,
    values,
    owns: (name) => queue.owns(name),
    queued: (name) => queue.has(name),
    live: () => !closed && !stopped,
    read: (key) => storage.get(key),
    same: storage.sameStored?.bind(storage) ?? cloneEqual,
    sameNow,
    retryMs,
    retryMaxMs,
    applied: emitChanges,
    overruled: overruledEmitter.emit,
  });

  const subscription = createSubscription(storage, prefix, (changes) => {
    if (!firstRead.hear(changes)) remote.apply(changes);
  });
  if (writable()) subscription.start();

  const stopFlushingOnLeave = flushOnLeave(!stopped, queue.leave);

  const local = createLocalWrites({
    values,
    queue,
    remote,
    unread: firstRead.unread,
    done: () => stopped || closing.began(),
    emit: emitChanges,
  });

  const detach = (): void => {
    firstRead.stopRetrying();
    remote.stop();
    subscription.stop();
    stopFlushingOnLeave();
  };

  const cache: OwnedRecordCache = {
    prefix,
    get revision() {
      return values.revision;
    },
    get writable() {
      return !closing.began() && writable();
    },
    ...held,
    set: local.set,
    delete: local.remove,
    sameStored: sameNow,
    subscribe: changed.subscribe,
    flush: local.flush,
    pending: (name) => queue.owns(name),
    read: firstRead.read,
    whenRead: firstRead.whenRead,
    close: async () => (await closing.close()) && !local.lost(),
    onOverruled: overruledEmitter.subscribe,
    notices,
    stopWriting: () => {
      stopped = true;
      queue.discard();
      detach();
    },
    detached: () => detachedCopy(options, held.entries(), firstRead.unread()),
  };
  return { cache, readNow: firstRead.readNow };
}

/** `emit`, a batch raised while a pass is running delivered once that pass ends, so every listener hears changes in
 *  the order they were made and ends on the value the cache holds: a listener writing the record it is told of would
 *  otherwise have the listeners after it hear its write, then the older change. `notices` counts them. */
function inOrder(emit: (changes: RecordChange[]) => void): { emit(changes: RecordChange[]): void; notices: { raised: number; told: number } } {
  const notices = { raised: 0, told: 0 };
  const waiting: RecordChange[][] = [];
  let delivering = false;
  return {
    notices,
    emit: (changes) => {
      waiting.push(changes);
      notices.raised++;
      if (delivering) return;
      delivering = true;
      try {
        for (let next = waiting.shift(); next; next = waiting.shift()) {
          emit(next);
          notices.told++;
        }
      } finally {
        delivering = false;
      }
    },
  };
}

function detachedCopy(options: CreateRecordCacheOptions, initial: [string, unknown][], unread: boolean): OwnedRecordCache {
  const { cache } = buildCache({ ...options, initial, writable: false }, unread);
  void cache.close();
  return cache;
}

/** Runs `shut` once, however often `close` is called. `began` turns true before `shut` calls any adapter code, which may
 *  write to the cache or close it again: nothing written since is sent, no first read lands, and the cache reads as
 *  not writable. */
function createClosing(shut: () => Promise<boolean>): { began(): boolean; close(): Promise<boolean> } {
  let began = false;
  let finish = (_sent: Promise<boolean>): void => {};
  const closed = new Promise<boolean>((resolve) => {
    finish = resolve;
  });
  return {
    began: () => began,
    close: () => {
      if (!began) {
        began = true;
        finish(shut());
      }
      return closed;
    },
  };
}

let revisions = 0;

/** A cache's records, whose `revision` moves with every write to them, whoever makes it. */
class HeldRecords extends Map<string, unknown> {
  revision = 0;

  override set(name: string, value: unknown): this {
    this.revision = ++revisions;
    return super.set(name, value);
  }

  override delete(name: string): boolean {
    this.revision = ++revisions;
    return super.delete(name);
  }
}

/** The members of a cache that read and seed the values it holds in memory. */
function heldValues(
  values: Map<string, unknown>,
): Pick<OwnedRecordCache, 'has' | 'get' | 'entries' | 'seed'> {
  return {
    has: (name) => values.has(name),
    get: (name) => values.get(name),
    entries: (namePrefix = '') => [...values].filter(([name]) => name.startsWith(namePrefix)),
    seed: (entries) => {
      for (const [name, value] of entries) {
        if (value === undefined) values.delete(name);
        else values.set(name, value);
      }
    },
  };
}

/** Runs `flush` whenever the page goes away, for a cache that `sends`; answers the stop. A cache opened unwritable
 *  never sends, so it listens for nothing, and a cache opened during a render React discards leaves nothing behind. */
function flushOnLeave(sends: boolean, flush: () => void): () => void {
  return sends ? onLeave(flush) : () => {};
}

/** A cache's one subscription to other writers' changes. */
function createSubscription(
  storage: StorageAdapter,
  prefix: string,
  on: (changes: StorageChange[]) => void,
): { start(): void; stop(): void } {
  let stop: (() => void) | undefined;
  return {
    start: () => {
      stop = storage.subscribe?.(prefix, on);
    },
    stop: () => {
      stop?.();
      stop = undefined;
    },
  };
}

/** Read every record under `prefix` and hold them. A failed read opens the
 *  cache empty with writing off, so it never overwrites what it could not
 *  read, and tries again on a backoff. When a read lands, the cache holds it,
 *  reports it as remote changes, and starts writing, sending first whatever
 *  was written meanwhile. */
export async function openRecords(options: RecordCacheOptions): Promise<OwnedRecordCache> {
  const { cache } = buildCache(options, true);
  await cache.read();
  return cache;
}

/** `openRecords` without the wait: the cache is unread on return and its first read under way, which `whenRead` follows.
 *  What is written before that lands is held, and sent once it does. Calls `onWritesDrained` as `openRecordsSync` does. */
export function openRecordsUnread(options: RecordCacheOptions, onWritesDrained?: () => void): OwnedRecordCache {
  const { cache } = buildCache(options, true, onWritesDrained);
  void cache.read();
  return cache;
}

/** `openRecords` for an adapter that reads synchronously: the cache is ready
 *  on return. A failed read opens it empty with writing off, and it recovers
 *  the way `openRecords` does. Calls `onWritesDrained` after a flush leaves
 *  no queued or in-flight writes, including after a retry. */
export function openRecordsSync(
  options: RecordCacheOptions & { storage: SyncStorageAdapter },
  onWritesDrained?: () => void,
): OwnedRecordCache {
  const { storage } = options;
  const { cache, readNow } = buildCache(options, true, onWritesDrained);
  readNow((prefix) => storage.listSync(prefix));
  return cache;
}
