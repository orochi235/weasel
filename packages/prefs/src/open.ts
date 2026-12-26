import type { StorageAdapter, SyncStorageAdapter } from '@weasel-js/storage';
import { prefLeaves, type PrefGroup } from '@weasel-js/prefs-schema';
import { createOpenCaches } from './openCaches';
import { holdLayers, layersNamed, type PrefsCommonOptions, type PrefsLayersOptions, storedIn, storeOverLayers, syncLayersNamed } from './openLayers';
import type { PrefsStore } from './store';

/** A store's records in one set of storage, its only layer, called `user`. */
export interface PrefsStorageOptions {
  storage: StorageAdapter;
  /** Prepended to every record's key: `'myapp.prefs.'`. */
  prefix: string;
}

/** Options for `openPrefs`: `storage` and `prefix`, or `layers`. */
export type PrefsOptions = PrefsCommonOptions & (PrefsStorageOptions | PrefsLayersOptions);

/** Options for `openPrefsSync` and `usePrefsStore`: as `openPrefs` takes, with storage that can be read at once. Of several
 *  layers only the one written to needs such storage; another says nothing until it has been read. */
export type PrefsSyncOptions = PrefsCommonOptions & ((PrefsStorageOptions & { storage: SyncStorageAdapter }) | PrefsLayersOptions);

/** Load every stored value for `schema`, migrate it, and return the store. It waits for every layer to be read. */
export async function openPrefs<S extends PrefGroup>(
  schema: S,
  options: PrefsOptions,
): Promise<PrefsStore<S>> {
  // A schema, or layers, it refuses throw before storage is opened or migrated.
  prefLeaves(schema);
  const { layers } = layersNamed(options);
  const caches = createOpenCaches({ areLent: false });
  try {
    await Promise.all(layers.map(async (layer) => {
      const stored = storedIn(layer);
      if (stored) await caches.read(stored);
    }));
    const held = holdLayers(layers, caches, options.migrations);
    await held.sendMigrated();
    return storeOverLayers(schema, held, caches, options, caches.close);
  } catch (error) {
    caches.close();
    throw error;
  }
}

/** `openPrefs` for an adapter that reads synchronously: the store is ready
 *  on return, so values can be read before anything renders. */
export function openPrefsSync<S extends PrefGroup>(
  schema: S,
  options: PrefsSyncOptions,
): PrefsStore<S> {
  prefLeaves(schema);
  const layers = syncLayersNamed(options);
  const caches = createOpenCaches({ areLent: false });
  try {
    const held = holdLayers(layers, caches, options.migrations);
    void held.sendMigrated();
    return storeOverLayers(schema, held, caches, options, caches.close);
  } catch (error) {
    caches.close();
    throw error;
  }
}
