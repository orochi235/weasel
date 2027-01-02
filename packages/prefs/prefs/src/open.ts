import type { SyncStorageAdapter } from '@weasel-js/storage';
import { prefLeaves, type PrefGroup } from '@weasel-js/prefs-schema';
import { createOpenCaches } from './openCaches';
import { holdLayers, layersNamed, type PrefsLayersOptions, type PrefsOptions, storedIn, storeOverLayers, syncLayersNamed } from './openLayers';
import type { PrefsStore } from './store';

/** Load every stored value for `schema`, migrate it, and return the store. It waits for every layer to be read. */
export async function openPrefs<S extends PrefGroup>(
  schema: S,
  options: PrefsOptions | PrefsLayersOptions,
): Promise<PrefsStore<S>> {
  // A schema, or layers, it refuses throw before storage is opened or migrated.
  prefLeaves(schema);
  const { layers } = layersNamed(options);
  const caches = createOpenCaches({ areLent: false });
  try {
    await Promise.all(layers.map(async (layer) => {
      const stored = storedIn(layer.name, layer);
      if (stored) await caches.read(stored, options.migrations ?? []);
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
 *  on return, so values can be read before anything renders. Of several layers
 *  only the one written to needs such an adapter; another says nothing until it
 *  has been read. */
export function openPrefsSync<S extends PrefGroup>(
  schema: S,
  options: (PrefsOptions & { storage: SyncStorageAdapter }) | PrefsLayersOptions,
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
