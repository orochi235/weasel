// What a store is opened over: which layers its options name, checked before
// any storage is opened, and the cache each is read through.

import type { PrefGroup, PrefLineage, PrefValidator } from '@weasel-js/prefs-schema';
import type { StorageAdapter, SyncStorageAdapter } from '@weasel-js/storage';
import type { PrefBlend } from './blend';
import { checkLayerNames, isFixedSource, type OpenedSource, type PrefCacheLayer, type PrefLayer, type PrefLayerSource, writesOf } from './layers';
import type { PrefsMigration } from './migrated';
import type { CacheRequest, HeldCache, OpenCaches } from './openCaches';
import { fixedCache } from './readOnlyCaches';
import { createPrefsStore, type PrefsStore } from './store';

/** Options for `openPrefs` and `openPrefsSync`: a store's records in one set of storage, its only layer, called `user`. */
export interface PrefsOptions {
  storage: StorageAdapter;
  /** Prepended to every record's key: `'myapp.prefs.'`. */
  prefix: string;
  /** `migrations[i]` takes stored records from version `i` to `i + 1`. The
   *  current version is `migrations.length`. Each layer is migrated by itself, from its own version. */
  migrations?: readonly PrefsMigration[];
  /** Validators for app-defined kinds, keyed by `kind`. One given for a
   *  built-in kind replaces that kind's own rule. */
  validators?: Readonly<Record<string, PrefValidator>>;
  /** How a split value's alternatives fold into one for app-defined kinds,
   *  keyed by `kind`. One given for a built-in kind replaces that kind's
   *  own. A kind with none takes its heaviest alternative. */
  blends?: Readonly<Record<string, PrefBlend>>;
  /** The parents of the options of each selector the schema admits, by the selector's path: an option holding no value
   *  of its own reads its nearest ancestor's before the shared one. An `enum` selector's options name theirs in
   *  the schema. */
  lineage?: PrefLineage;
}

/** Options for `openPrefs`, `openPrefsSync`, and `usePrefsStore` in place of `PrefsOptions`: a store's records in several
 *  layers. */
export interface PrefsLayersOptions extends Pick<PrefsOptions, 'migrations' | 'validators' | 'blends' | 'lineage'> {
  storage?: undefined;
  prefix?: undefined;
  /** Nearest first: the first one holding a value for what is read answers, and the schema where none does. */
  layers: readonly PrefLayer[];
  /** The layer a write goes to that names none, unless the leaf's own `layers` lists one that can be written. Required where
   *  more than one can be. Where none can, it is the first that `setLayer` gives storage to write to. */
  writes?: string;
}

/** The layers a store's options name, `storage` and `prefix` alone being one called `user`, and the index of the one it
 *  writes to, -1 for none. Throws where they can't be opened. */
export function layersNamed(options: object): { layers: readonly PrefLayer[]; writes: number } {
  const { storage, prefix, layers, writes } = options as Partial<PrefsOptions> & Pick<Partial<PrefsLayersOptions>, 'layers' | 'writes'>;
  if ((storage === undefined) === (layers === undefined) || (storage && writes !== undefined)) {
    throw new Error('[prefs] a store is opened over `storage` and `prefix`, or over `layers` and the one it `writes` to: give one of the two');
  }
  if (storage) return { layers: [{ name: 'user', storage, prefix }], writes: 0 };
  checkLayerNames(layers!.map(({ name }) => name));
  for (const layer of layers!) checkSource(layer.name, layer);
  return { layers: layers!, writes: writesOf(layers!.map((layer) => ({ name: layer.name, readOnly: isFixedSource(layer) })), writes) };
}

/** `layersNamed`, for a store that has its values on return: throws too where the layer it writes to can't be read at once. */
export function syncLayersNamed(options: object): readonly PrefLayer[] {
  const { layers, writes } = layersNamed(options);
  const written = (options as Partial<PrefsLayersOptions>).layers?.[writes];
  if (written && !(storedIn(written.name, written)?.storage as Partial<SyncStorageAdapter>).listSync) {
    throw new Error(`[prefs] the store writes to the layer "${written.name}", whose storage can't be read at once (it has no \`listSync\`): open it with \`openPrefs\``);
  }
  return layers;
}

function checkSource(name: string, source: PrefLayerSource): void {
  const { storage, values } = source as { storage?: unknown; values?: unknown };
  if ((storage === undefined) === (values === undefined)) throw new Error(`[prefs] the layer "${name}" is kept in \`storage\` or given as \`values\`: give one of the two`);
}

/** The storage the layer called `name` is kept in; `undefined` for values. */
export function storedIn(name: string, source: PrefLayerSource): CacheRequest | undefined {
  const { storage, prefix = '', readOnly = false } = source as Partial<Extract<PrefLayerSource, { storage: unknown }>>;
  return storage && { name, storage, prefix, readOnly };
}

/** The cache the layer called `name` is read through. */
function openSource(name: string, source: PrefLayerSource, caches: OpenCaches, migrations: readonly PrefsMigration[]): HeldCache {
  checkSource(name, source);
  const stored = storedIn(name, source);
  if (stored) return caches.hold(stored, migrations);
  return { cache: fixedCache(name, source as Extract<PrefLayerSource, { values: unknown }>, migrations), stop: (drained) => drained?.(), migrated: false };
}

/** Every one of `layers` open, and what of the records migrated is still to be sent. */
export interface HeldLayers {
  layers: readonly PrefCacheLayer[];
  /** Sends what migrating them changed. */
  sendMigrated(): Promise<unknown>;
  /** Lets go of them all, for an open that failed. */
  stop(): void;
}

/** Opens each of `layers` through `caches`. One that throws lets go of those before it. */
export function holdLayers(layers: readonly PrefLayer[], caches: OpenCaches, migrations: readonly PrefsMigration[] = []): HeldLayers {
  const held: HeldCache[] = [];
  const stop = (): void => held.forEach((each) => each.stop());
  try {
    for (const layer of layers) held.push(openSource(layer.name, layer, caches, migrations));
  } catch (error) {
    stop();
    throw error;
  }
  return {
    layers: layers.map((source, i): PrefCacheLayer => {
      const { name, label, canLock } = source;
      return { name, label, canLock, readOnly: isFixedSource(source), source, cache: held[i]!.cache, stop: held[i]!.stop };
    }),
    sendMigrated: () => Promise.all(held.filter(({ migrated }) => migrated).map(({ cache }) => cache.flush())),
    stop,
  };
}

/** A store over the layers `held`, which opens those `setLayer` gives it through `caches`. They are let go of where it throws. */
export function storeOverLayers<S extends PrefGroup>(
  schema: S, held: HeldLayers, caches: OpenCaches, options: Omit<PrefsLayersOptions, 'storage' | 'prefix' | 'layers'>, onClose?: () => void,
): PrefsStore<S> {
  const { migrations = [], validators, blends, lineage, writes } = options;
  const open = (name: string, source: PrefLayerSource): OpenedSource => {
    const { cache, stop, migrated } = openSource(name, source, caches, migrations);
    if (migrated) void cache.flush();
    return { cache, stop };
  };
  try {
    return createPrefsStore(schema, { layers: held.layers, writes, open }, validators, onClose, migrations.length, blends, lineage, migrations);
  } catch (error) {
    held.stop();
    throw error;
  }
}
