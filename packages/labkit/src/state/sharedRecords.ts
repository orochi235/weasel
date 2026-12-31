import { createKeyedEmitter } from '@weasel-js/registry';
import type {
  OwnedRecordCache,
  RecordCache,
  RecordCacheOptions,
  RecordChange,
} from '@weasel-js/storage';

/** One record cache as several holders on a page see it. */
export interface SharedRecords {
  readonly cache: OwnedRecordCache;
  /** A cache of a new holder's own over the shared records. Its `close` ends that holder alone, answering what `sent`
   *  does: whether what the holder had queued was stored. */
  hold(sent: () => Promise<boolean>): OwnedRecordCache;
}

/** A live holder. `landed` resolves its `whenRead`, once it has asked and until the read lands. */
interface Holder {
  landed: (() => void) | null;
}

/** What a holder has among those sharing its cache, until it leaves. */
interface Seat {
  /** Run `make`, whose writes to the cache are this holder's. */
  write(make: () => void): void;
  subscribe: OwnedRecordCache['subscribe'];
  onOverruled: OwnedRecordCache['onOverruled'];
  /** Whether the cache has been read. */
  read(): boolean;
  /** Call `landed` once it is, unless the holder has left. */
  onRead(landed: () => void): void;
  leave(): void;
}

/** `value` as another writer's change would bring it: a copy, so no two holders keep one object. A value only a
 *  JSON-backed adapter can store has no clone, and is handed over as it is. */
export function ownCopy(value: unknown): unknown {
  try {
    return structuredClone(value);
  } catch {
    return value;
  }
}

/**
 * Shares `cache`, just opened, between holders that each see it as a cache of their own: a holder's write is `local`
 * to its subscribers and `remote` to every other holder's.
 *
 * Other holders hear a write in a microtask, as they would another tab's: a lab writes one change as several records,
 * and must not be answered halfway through. What they hear is what the cache holds by then.
 */
export async function shareRecords(
  open: (options: Pick<RecordCacheOptions, 'localWriter'>) => Promise<OwnedRecordCache>,
): Promise<SharedRecords> {
  const writer = { current: null as Holder | null };
  const cache = await open({ localWriter: () => writer.current });
  const join = seatsAt(cache, writer);
  return { cache, hold: (sent) => heldThrough(cache, join(), sent) };
}

/** The seats holders of `cache` take, told of each other's writes and of the cache's own changes. */
function seatsAt(cache: OwnedRecordCache, writer: { current: Holder | null }): () => Seat {
  const live = new Set<Holder>();
  const changed = createKeyedEmitter<Holder, [RecordChange[]]>();
  const overruled = createKeyedEmitter<Holder, [[string, unknown][]]>();
  // The records written and not yet told to the other holders, with who wrote each last.
  let untold = new Map<string, Holder>();
  // Nobody has stopped a cache just opened, so it reads as writable exactly when it has been read.
  let read = cache.writable;

  const tell = (): void => {
    const due = untold;
    untold = new Map();
    for (const holder of [...live]) {
      if (changed.size(holder) === 0) continue;
      const changes: RecordChange[] = [];
      for (const [name, writer] of due) {
        // One a holder told before this one has rewritten is told in its own turn.
        if (writer === holder || untold.has(name)) continue;
        changes.push({ name, value: ownCopy(cache.get(name)), origin: 'remote' });
      }
      if (changes.length > 0) changed.emit(holder, changes);
    }
  };

  const wrote = (writer: Holder, changes: RecordChange[]): void => {
    if (untold.size === 0) queueMicrotask(tell);
    for (const { name } of changes) untold.set(name, writer);
    changed.emit(writer, changes);
  };

  const heard = (changes: RecordChange[]): void => {
    for (const { name } of changes) untold.delete(name);
    for (const holder of [...live]) {
      if (changed.size(holder) === 0) continue;
      const own = changes
        .filter(({ name }) => !untold.has(name))
        .map((change) => ({ ...change, value: ownCopy(change.value) }));
      if (own.length > 0) changed.emit(holder, own);
    }
  };

  cache.subscribe((changes, by) => {
    if (by) wrote(by as Holder, changes);
    else heard(changes);
  });
  cache.onOverruled((changes) => {
    for (const holder of [...live]) overruled.emit(holder, changes);
  });
  if (!read) {
    void cache.whenRead().then(() => {
      read = true;
      for (const holder of [...live]) holder.landed?.();
    });
  }

  return () => {
    const me: Holder = { landed: null };
    live.add(me);
    return {
      write: (make) => {
        const outer = writer.current;
        writer.current = me;
        try {
          make();
        } finally {
          writer.current = outer;
        }
      },
      subscribe: (listener) => changed.subscribe(me, listener),
      onOverruled: (listener) => overruled.subscribe(me, listener),
      read: () => read,
      onRead: (landed) => {
        me.landed = landed;
      },
      leave: () => {
        live.delete(me);
        changed.clear(me);
        overruled.clear(me);
        me.landed = null;
      },
    };
  };
}

const closedHolders = new WeakSet<RecordCache>();

export function isClosedHolder(records: RecordCache): boolean {
  return closedHolders.has(records);
}

/** `cache` as the holder in `seat` sees it. Closed, it reads on and does nothing else. */
function heldThrough(
  cache: OwnedRecordCache,
  seat: Seat,
  sent: () => Promise<boolean>,
): OwnedRecordCache {
  let whenRead: Promise<void> | null = null;
  let closed: Promise<boolean> | null = null;
  let wasRead = false;
  let refused = false;

  const write = (make: () => void): void => {
    if (closed) refused = true;
    else seat.write(make);
  };
  const release = (): Promise<boolean> => {
    let finish = (_sent: Promise<boolean>): void => {};
    // Set before `sent` runs an adapter, which may write here or close this again.
    closed = new Promise((resolve) => {
      finish = resolve;
    });
    closedHolders.add(holder);
    wasRead = seat.read();
    seat.leave();
    finish(sent());
    return closed;
  };
  const close = async (): Promise<boolean> => (await (closed ?? release())) && !refused;

  const holder: OwnedRecordCache = {
    prefix: cache.prefix,
    get revision() {
      return cache.revision;
    },
    get writable() {
      return !closed && cache.writable;
    },
    has: cache.has,
    get: cache.get,
    entries: cache.entries,
    sameStored: cache.sameStored,
    pending: cache.pending,
    detached: cache.detached,
    set: (name, value) => write(() => cache.set(name, value)),
    delete: (name) => write(() => cache.delete(name)),
    edit: (name, value, edit) => write(() => cache.edit(name, value, edit)),
    seed: (entries) => {
      if (!closed) cache.seed(entries);
    },
    stopWriting: () => {
      if (!closed) cache.stopWriting();
    },
    subscribe: (listener) => (closed ? () => {} : seat.subscribe(listener)),
    onOverruled: (listener) => (closed ? () => {} : seat.onOverruled(listener)),
    flush: () => (closed ? close() : cache.flush()),
    read: () => (closed ? Promise.resolve(wasRead) : cache.read()),
    whenRead: () => {
      if (closed ? wasRead : seat.read()) return Promise.resolve();
      whenRead ??= new Promise((resolve) => {
        if (!closed) seat.onRead(resolve);
      });
      return whenRead;
    },
    close,
  };
  return holder;
}
