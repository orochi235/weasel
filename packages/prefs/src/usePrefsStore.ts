import { useCallback, useSyncExternalStore } from 'react';
import { prefLeaves, type PrefGroup } from '@weasel-js/prefs-schema';
import type { SyncStorageAdapter } from '@weasel-js/storage';
import { createOpenCaches } from './openCaches';
import { holdLayers, type PrefsLayersOptions, type PrefsOptions, storeOverLayers, syncLayersNamed } from './openLayers';
import type { PrefsStore } from './store';

/** The store open for one schema, and how many mounted components hold it. */
interface Held {
  store: PrefsStore<PrefGroup> | null;
  holders: number;
}

/** The store options `usePrefsStore` takes, or `PrefsLayersOptions`: a store's, with the synchronous storage it reads at once. */
export type UsePrefsStoreOptions = PrefsOptions & { storage: SyncStorageAdapter };

/** What a store is opened over, as components are compared by it: the `layers` array, or the storage and prefix. */
interface Origin {
  over: object;
  prefix: string;
}
function originOf(options: UsePrefsStoreOptions | PrefsLayersOptions): Origin {
  if (options.storage) return { over: options.storage, prefix: options.prefix };
  // Neither form: say so, rather than fail to look it up.
  if (!options.layers) syncLayersNamed(options);
  return { over: options.layers, prefix: '' };
}

const caches = createOpenCaches({ areLent: true });
const stores = new WeakMap<object, Map<string, Map<PrefGroup, Held>>>();

function heldOf({ over, prefix }: Origin, schema: PrefGroup): Held {
  let byPrefix = stores.get(over);
  if (!byPrefix) stores.set(over, (byPrefix = new Map()));
  let bySchema = byPrefix.get(prefix);
  if (!bySchema) byPrefix.set(prefix, (bySchema = new Map()));
  let entry = bySchema.get(schema);
  if (!entry) bySchema.set(schema, (entry = { store: null, holders: 0 }));
  return entry;
}

/** Close a store nothing holds a microtask on: after the remount StrictMode and fast refresh make in the
 *  same tick, which holds it again. */
function closeUnheldSoon({ over, prefix }: Origin, schema: PrefGroup, entry: Held): void {
  queueMicrotask(() => {
    if (entry.holders > 0) return;
    void entry.store?.close();
    entry.store = null;
    const byPrefix = stores.get(over);
    const bySchema = byPrefix?.get(prefix);
    if (bySchema?.get(schema) !== entry) return;
    bySchema.delete(schema);
    if (bySchema.size === 0) byPrefix!.delete(prefix);
  });
}

function acquire<S extends PrefGroup>(schema: S, options: UsePrefsStoreOptions | PrefsLayersOptions): PrefsStore<S> {
  prefLeaves(schema);
  const origin = originOf(options);
  const entry = heldOf(origin, schema);
  // A store a holder closed through its public `close` persists nothing more; the next to ask gets a fresh one.
  if (!entry.store || entry.store.closed) {
    try {
      const held = holdLayers(syncLayersNamed(options), caches, options.migrations);
      void held.sendMigrated();
      entry.store = storeOverLayers(schema, held, caches, options) as unknown as PrefsStore<PrefGroup>;
    } finally {
      // Opened by a render that may never mount, as one that throws here never does.
      if (entry.holders === 0) closeUnheldSoon(origin, schema, entry);
    }
  }
  return entry.store as unknown as PrefsStore<S>;
}

/**
 * A store for `schema`, open while the component is mounted: opened during
 * the first render, so that render has values, and closed, with its queued
 * writes sent, when the component unmounts.
 *
 * Components naming the same `storage`, `prefix`, and `schema`, or the same `layers` array and `schema`, share one
 * store, which closes when the last of them unmounts; one a component closes
 * itself is replaced by a fresh store at each holder's next render. Stores over the
 * same `storage` and `prefix` with different schemas, or through different layers, each read
 * the same records, so a write through one is read by the
 * others at once, and each hears it as a `local` change. They must pass the
 * same `migrations`: the records are migrated once, when the first that writes to them opens.
 *
 * `storage`, `layers`, and `schema` are compared by identity and `prefix` by value, so
 * keep the first three out of the render body. A change to any of them
 * closes the store and returns the one for the new ones. The `options`
 * object itself may be new every render: `writes`, `migrations`, `validators`, and
 * `lineage` are read when a store opens, so components sharing one share the first's, and a change to one of
 * them alone opens nothing.
 *
 * What `setLayer` gives a layer is seen by every component sharing the store, and lasts as long as it does: the store
 * opened after the last of them unmounts starts from `layers` again.
 */
export function usePrefsStore<S extends PrefGroup>(schema: S, options: UsePrefsStoreOptions | PrefsLayersOptions): PrefsStore<S> {
  const { over, prefix } = originOf(options);
  const hold = useCallback(() => {
    const entry = heldOf({ over, prefix }, schema);
    entry.holders++;
    return () => {
      if (--entry.holders === 0) closeUnheldSoon({ over, prefix }, schema, entry);
    };
  }, [over, prefix, schema]);
  // Read again once held, so a store closed between render and mount is
  // replaced before anything uses it.
  const current = () => acquire(schema, options);
  return useSyncExternalStore(hold, current, current);
}
