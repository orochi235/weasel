import { createKeyedEmitter } from '@weasel-js/registry';
import type { OwnedRecordCache, RecordChange } from '@weasel-js/storage';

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
export function shareRecords(cache: OwnedRecordCache): SharedRecords {
  const live = new Set<Holder>();
  const changed = createKeyedEmitter<Holder, [RecordChange[]]>();
  const overruled = createKeyedEmitter<Holder, [[string, unknown][]]>();
  let writing: Holder | null = null;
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
    let first = true;
    for (const holder of [...live]) {
      const current = changes.filter(({ name }) => !untold.has(name));
      const own = first
        ? current
        : current.map((change) => ({ ...change, value: ownCopy(change.value) }));
      first = false;
      if (own.length > 0) changed.emit(holder, own);
    }
  };

  cache.subscribe((changes) => {
    if (writing && changes[0]?.origin === 'local') wrote(writing, changes);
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

  const hold = (sent: () => Promise<boolean>): OwnedRecordCache => {
    const me: Holder = { landed: null };
    live.add(me);
    let whenRead: Promise<void> | null = null;
    let closed: Promise<boolean> | null = null;
    let wasRead = false;
    let refused = false;

    const write = (make: () => void): void => {
      if (closed) {
        refused = true;
        return;
      }
      const outer = writing;
      writing = me;
      try {
        make();
      } finally {
        writing = outer;
      }
    };
    const release = (): Promise<boolean> => {
      let finish = (_sent: Promise<boolean>): void => {};
      // Set before `sent` runs an adapter, which may write here or close this again.
      closed = new Promise((resolve) => {
        finish = resolve;
      });
      wasRead = read;
      live.delete(me);
      changed.clear(me);
      overruled.clear(me);
      me.landed = null;
      finish(sent());
      return closed;
    };
    const close = async (): Promise<boolean> => (await (closed ?? release())) && !refused;

    return {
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
      seed: (entries) => {
        if (!closed) cache.seed(entries);
      },
      stopWriting: () => {
        if (!closed) cache.stopWriting();
      },
      subscribe: (listener) => (closed ? () => {} : changed.subscribe(me, listener)),
      onOverruled: (listener) => (closed ? () => {} : overruled.subscribe(me, listener)),
      flush: () => (closed ? close() : cache.flush()),
      read: () => (closed ? Promise.resolve(wasRead) : cache.read()),
      whenRead: () => {
        if (closed ? wasRead : read) return Promise.resolve();
        whenRead ??= new Promise((resolve) => {
          if (!closed) me.landed = resolve;
        });
        return whenRead;
      },
      close,
    };
  };
  return { cache, hold };
}
