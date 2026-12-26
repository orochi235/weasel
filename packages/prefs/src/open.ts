import {
  openRecords,
  openRecordsSync,
  type OwnedRecordCache,
  type StorageAdapter,
  type SyncStorageAdapter,
} from '@weasel-js/storage';
import type { PrefBlend } from './blend';
import { type PrefsMigration, runPrefsMigrations, watchPrefsVersion } from './migrate';
import { prefLeaves, type PrefLineage, type PrefValidator, type PrefGroup } from '@weasel-js/prefs-schema';
import { createPrefsStore, type PrefsStore } from './store';

/** Options for `openPrefs` and `openPrefsSync`. */
export interface PrefsOptions {
  storage: StorageAdapter;
  /** Prepended to every record's key: `'myapp.prefs.'`. */
  prefix: string;
  /** `migrations[i]` takes stored records from version `i` to `i + 1`. The
   *  current version is `migrations.length`. */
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

/** Load every stored value for `schema`, migrate it, and return the store. */
export async function openPrefs<S extends PrefGroup>(
  schema: S,
  options: PrefsOptions,
): Promise<PrefsStore<S>> {
  // A schema it refuses throws before storage is opened or migrated.
  prefLeaves(schema);
  const cache = await openRecords({ storage: options.storage, prefix: options.prefix });
  const { stop, migrated } = watchAndMigrate(cache, options);
  if (migrated) await cache.flush();
  return storeOver(schema, cache, stop, options);
}

/** `openPrefs` for an adapter that reads synchronously: the store is ready
 *  on return, so values can be read before anything renders. */
export function openPrefsSync<S extends PrefGroup>(
  schema: S,
  options: PrefsOptions & { storage: SyncStorageAdapter },
): PrefsStore<S> {
  prefLeaves(schema);
  const { cache, stop } = openPrefsCacheSync(options);
  return storeOver(schema, cache, stop, options);
}

/** The migrated cache `openPrefsSync` builds its store over, and what stops
 *  its version watch. */
export function openPrefsCacheSync(
  options: PrefsOptions & { storage: SyncStorageAdapter },
  onWritesDrained?: () => void,
): { cache: OwnedRecordCache; stop: () => void } {
  const cache = openRecordsSync({ storage: options.storage, prefix: options.prefix }, onWritesDrained);
  const { stop, migrated } = watchAndMigrate(cache, options);
  if (migrated) void cache.flush();
  return { cache, stop };
}

/** The version watch attached, before migrations run so a peer's version bump during the open's own flush is
 *  heard, and on an unread cache too, whose late read reports its records' version the same way. Both the watch
 *  and the cache are released where a migration throws. */
function watchAndMigrate(cache: OwnedRecordCache, options: PrefsOptions): { stop: () => void; migrated: boolean } {
  const stop = watchPrefsVersion(cache, options.migrations ?? []);
  try {
    return { stop, migrated: runPrefsMigrations(cache, options.migrations ?? []) };
  } catch (error) {
    release(cache, stop);
    throw error;
  }
}

function storeOver<S extends PrefGroup>(schema: S, cache: OwnedRecordCache, stop: () => void, options: PrefsOptions): PrefsStore<S> {
  try {
    return createPrefsStore(schema, cache, options.validators, stop, options.migrations?.length ?? 0, options.blends, options.lineage);
  } catch (error) {
    release(cache, stop);
    throw error;
  }
}

/** What a failed open gives back: the version watch, and the cache with its storage and lifecycle listeners. */
function release(cache: OwnedRecordCache, stop: () => void): void {
  stop();
  void cache.close();
}
