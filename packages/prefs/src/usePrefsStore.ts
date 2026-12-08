import { createLatest, type Latest } from '@weasel-js/registry';
import { createRecordCache, type OwnedRecordCache, type StorageAdapter, type SyncStorageAdapter } from '@weasel-js/storage';
import { useCallback, useSyncExternalStore } from 'react';
import { prefLeaves, type PrefGroup } from '@weasel-js/prefs-schema';
import { openPrefsCacheSync, type PrefsOptions } from './open';
import { createPrefsStore, type PrefsStore } from './store';

/** The store open for one schema, and how many mounted components hold it. */
interface Held {
  store: PrefsStore<PrefGroup> | null;
  holders: number;
}

/** The one cache open on a prefix, and a store over it for each schema in use. */
interface Shared {
  open: { cache: OwnedRecordCache; stop: () => void } | null;
  bySchema: Map<PrefGroup, Held>;
  retirement: Latest;
}

/** The store options `usePrefsStore` takes: a store's, with the synchronous storage it reads at once. */
export type UsePrefsStoreOptions = PrefsOptions & { storage: SyncStorageAdapter };

const shared = new WeakMap<StorageAdapter, Map<string, Shared>>();

function sharedAt(storage: StorageAdapter, prefix: string): Shared {
  let byPrefix = shared.get(storage);
  if (!byPrefix) shared.set(storage, (byPrefix = new Map()));
  let entry = byPrefix.get(prefix);
  if (!entry) byPrefix.set(prefix, (entry = { open: null, bySchema: new Map(), retirement: createLatest() }));
  return entry;
}

function heldOf(at: Shared, schema: PrefGroup): Held {
  let entry = at.bySchema.get(schema);
  if (!entry) at.bySchema.set(schema, (entry = { store: null, holders: 0 }));
  return entry;
}

/** `cache` for one store among several: closing it sends queued writes and leaves the cache open for the others,
 *  and the store then reads and writes a copy of its own, which reaches neither storage nor the others. */
const lent = (cache: OwnedRecordCache, storage: StorageAdapter): OwnedRecordCache => {
  let at = cache;
  const close = (): Promise<boolean> => {
    // Closed already: the copy holds this store's own writes since, which a second copy would lose.
    if (at !== cache) return at.close();
    const sent = cache.flush();
    at = createRecordCache({ storage, prefix: cache.prefix, initial: cache.entries(), writable: false });
    void at.close();
    return sent;
  };
  return new Proxy(cache, {
    get: (_, key) => (key === 'close' ? close : Reflect.get(at, key)),
  });
};

/** Close a store nothing holds, and the cache once no store is over it, a
 *  microtask on: after the remount StrictMode and fast refresh make in the
 *  same tick, which holds it again. */
function closeUnheldSoon(storage: StorageAdapter, prefix: string, schema: PrefGroup, entry: Held): void {
  queueMicrotask(() => {
    if (entry.holders > 0) return;
    void entry.store?.close();
    entry.store = null;
    const byPrefix = shared.get(storage);
    const at = byPrefix?.get(prefix);
    if (!at || !byPrefix) return;
    if (at.bySchema.get(schema) === entry) at.bySchema.delete(schema);
    if (at.bySchema.size > 0) return;
    void closeSharedOnceFlushed(byPrefix, prefix, at);
  });
}

/** Close the prefix's cache once its writes have landed, so a cache opened next lists them; a store held again
 *  meanwhile reuses it, pending writes and all, and it stays open. */
async function closeSharedOnceFlushed(byPrefix: Map<string, Shared>, prefix: string, at: Shared): Promise<void> {
  const holds = at.retirement.take();
  const current = () => holds() && at.bySchema.size === 0 && byPrefix.get(prefix) === at;
  let flushed = await at.open?.cache.flush();
  if (flushed === false && current()) flushed = await at.open?.cache.flush();
  if (flushed === false || !current()) return;
  at.open?.stop();
  void at.open?.cache.close();
  byPrefix.delete(prefix);
}

function acquire<S extends PrefGroup>(schema: S, options: UsePrefsStoreOptions): PrefsStore<S> {
  const { storage, prefix } = options;
  prefLeaves(schema);
  const at = sharedAt(storage, prefix);
  const entry = heldOf(at, schema);
  // A store a holder closed through its public `close` persists nothing more; the next to ask gets a fresh one.
  if (!entry.store || entry.store.closed) {
    at.open ??= openPrefsCacheSync(options);
    entry.store = createPrefsStore(
      schema,
      lent(at.open.cache, storage),
      options.validators,
      undefined,
      options.migrations?.length ?? 0,
      options.blends,
    ) as unknown as PrefsStore<PrefGroup>;
    // Opened by a render that may never mount.
    if (entry.holders === 0) closeUnheldSoon(storage, prefix, schema, entry);
  }
  return entry.store as unknown as PrefsStore<S>;
}

/**
 * A store for `schema`, open while the component is mounted: opened during
 * the first render, so that render has values, and closed, with its queued
 * writes sent, when the component unmounts.
 *
 * Components naming the same `storage`, `prefix`, and `schema` share one
 * store, which closes when the last of them unmounts; one a component closes
 * itself is replaced by a fresh store at each holder's next render. Components naming the
 * same `storage` and `prefix` with different schemas each get a store of
 * their own over the same records, so a write through one is read by the
 * others at once, and each hears it as a `local` change. They must pass the
 * same `migrations`: the records are migrated once, when the first opens.
 *
 * `storage` and `schema` are compared by identity and `prefix` by value, so
 * keep the first two out of the render body. A change to any of the three
 * closes the store and returns the one for the new three. The `options`
 * object itself may be new every render: `migrations` and `validators` are
 * read when a store opens, and a change to either alone opens nothing.
 */
export function usePrefsStore<S extends PrefGroup>(schema: S, options: UsePrefsStoreOptions): PrefsStore<S> {
  const { storage, prefix } = options;
  const hold = useCallback(() => {
    const entry = heldOf(sharedAt(storage, prefix), schema);
    entry.holders++;
    return () => {
      if (--entry.holders === 0) closeUnheldSoon(storage, prefix, schema, entry);
    };
  }, [storage, prefix, schema]);
  // Read again once held, so a store closed between render and mount is
  // replaced before anything uses it.
  const current = () => acquire(schema, options);
  return useSyncExternalStore(hold, current, current);
}
