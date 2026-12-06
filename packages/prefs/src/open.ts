import {
  openRecords,
  openRecordsSync,
  type OwnedRecordCache,
  type StorageAdapter,
  type SyncStorageAdapter,
} from '@weasel-js/storage';
import type { PrefBlend } from './blend';
import { type PrefsMigration, runPrefsMigrations, watchPrefsVersion } from './migrate';
import { prefLeaves, type PrefValidator, type PrefGroup } from '@weasel-js/prefs-schema';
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
}

/** Load every stored value for `schema`, migrate it, and return the store. */
export async function openPrefs<S extends PrefGroup>(
  schema: S,
  options: PrefsOptions,
): Promise<PrefsStore<S>> {
  // A schema it refuses throws before storage is opened or migrated.
  prefLeaves(schema);
  const cache = await openRecords({ storage: options.storage, prefix: options.prefix });
  const stop = watch(cache, options);
  if (runPrefsMigrations(cache, options.migrations ?? [])) await cache.flush();
  return createPrefsStore(schema, cache, options.validators, stop, options.migrations?.length ?? 0, options.blends);
}

/** `openPrefs` for an adapter that reads synchronously: the store is ready
 *  on return, so values can be read before anything renders. */
export function openPrefsSync<S extends PrefGroup>(
  schema: S,
  options: PrefsOptions & { storage: SyncStorageAdapter },
): PrefsStore<S> {
  prefLeaves(schema);
  const { cache, stop } = openPrefsCacheSync(options);
  return createPrefsStore(schema, cache, options.validators, stop, options.migrations?.length ?? 0, options.blends);
}

/** The migrated cache `openPrefsSync` builds its store over, and what stops
 *  its version watch. */
export function openPrefsCacheSync(
  options: PrefsOptions & { storage: SyncStorageAdapter },
): { cache: OwnedRecordCache; stop: () => void } {
  const cache = openRecordsSync({ storage: options.storage, prefix: options.prefix });
  const stop = watch(cache, options);
  if (runPrefsMigrations(cache, options.migrations ?? [])) void cache.flush();
  return { cache, stop };
}

/** Attached before migrations run, so a peer's version bump during the open's
 *  own flush is heard, and on an unread cache too, whose late read reports
 *  its records' version the same way. */
const watch = (cache: OwnedRecordCache, options: PrefsOptions): (() => void) =>
  watchPrefsVersion(cache, options.migrations ?? []);
