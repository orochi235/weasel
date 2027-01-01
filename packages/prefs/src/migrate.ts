import type { OwnedRecordCache } from '@weasel-js/storage';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import { foundLateLocks, settleLateLocks } from './lateLocks';
import { findRecords, isVersion, migrateFound, type PrefsMigration } from './migrated';

export type { PrefsMigration };

/**
 * Bring `cache` up to `migrations.length`, the current version. Each record
 * is migrated from the version it is stamped with, so one already in this
 * build's shape is left alone and one an older writer left is caught up,
 * whatever the store's version record says. A migration is handed the
 * records that are at its version; every one it leaves is written back
 * stamped with the version reached, so it may replace values or mutate them
 * in place. Stops writing, and writes nothing, when the store or a record is
 * newer than this build knows or a migration throws. Returns whether it wrote.
 *
 * `stampAll` also stamps the records that needed no migration and carry no
 * stamp. An open does that; a watcher does not, since an unstamped record
 * arriving from another writer may be in a version it has yet to announce.
 */
export function runPrefsMigrations(
  cache: OwnedRecordCache,
  migrations: readonly PrefsMigration[],
  { stampAll = true, onStop }: { stampAll?: boolean; onStop?: () => void } = {},
): boolean {
  const target = migrations.length;
  const raw = cache.get(VERSION_RECORD);
  if (cache.has(VERSION_RECORD) && !isVersion(raw)) {
    console.warn(
      `[prefs] "${cache.prefix}" has an unreadable ${VERSION_RECORD} (${JSON.stringify(raw)}); opening read-only`,
    );
    cache.stopWriting();
    onStop?.();
    return false;
  }
  const stored = cache.has(VERSION_RECORD) ? (raw as number) : 0;
  const found = findRecords(cache.entries(), stored, target);
  if (found.newest > target) {
    console.warn(
      `[prefs] "${cache.prefix}" was written at version ${found.newest}, newer than this build's ${target}; opening read-only`,
    );
    cache.stopWriting();
    onStop?.();
    return false;
  }
  if (!cache.writable) return false;

  const result = migrateFound(found, migrations, stampAll);
  if ('threw' in result) {
    console.warn(
      `[prefs] migration ${result.threw} → ${result.threw + 1} for "${cache.prefix}" threw; opening read-only on the unmigrated records`,
      result.error,
    );
    cache.stopWriting();
    onStop?.();
    return false;
  }
  const changes = stored === target ? result.changes : [...result.changes, [VERSION_RECORD, target] as const];
  // One changed to `undefined` is deleted.
  for (const [name, record] of changes) cache.set(name, record);
  return changes.length > 0;
}

/**
 * Keep `cache` at this build's version while other writers change it. A
 * version past `migrations.length`, from a newer build in another tab, stops
 * persisting: this build would otherwise keep writing the old shape. A record
 * another writer leaves is migrated from the version it is stamped with, as
 * soon as it arrives; one with no stamp, from a build that wrote none, from
 * the version record that writer leaves with it. A version record another
 * writer deleted, a cleared store, is written back. Locks this session made in
 * a layer before it was read are put together with those its storage held.
 * Returns the unsubscribe.
 */
export function watchPrefsVersion(
  cache: OwnedRecordCache,
  migrations: readonly PrefsMigration[],
  onStop?: () => void,
): () => void {
  const target = migrations.length;
  // Once this cache has held a version, the records it holds are this
  // build's shape, and a missing version record is a cleared store.
  let versioned = cache.has(VERSION_RECORD);
  let stopped = false;
  const migrate = (): void => {
    const cleared = versioned && !cache.has(VERSION_RECORD);
    if (cleared) cache.set(VERSION_RECORD, target);
    const changed = runPrefsMigrations(cache, migrations, { stampAll: false, onStop });
    if (!cache.writable || (!cleared && !changed)) return;
    versioned = true;
    void cache.flush();
  };
  // A late first read that finds nothing reports no change to migrate on.
  void cache.whenRead({ isIdle: true }).then(() => {
    if (stopped || !cache.writable) return;
    migrate();
    // Sent at once: a list without the stored ones may be on its way.
    if (settleLateLocks(cache, target)) void cache.flush();
  });
  const canAccept = (changes: [string, unknown][]): boolean => {
    const version = changes.find(([name, value]) => name === VERSION_RECORD && value !== undefined)?.[1];
    const newest = findRecords(changes, target, target).newest;
    if (version !== undefined && !isVersion(version)) {
      console.warn(
        `[prefs] "${cache.prefix}" has an unreadable ${VERSION_RECORD} (${JSON.stringify(version)}) from another writer; no longer persisting`,
      );
    } else {
      const at = Math.max(version ?? target, newest);
      if (at <= target) return true;
      console.warn(
        `[prefs] "${cache.prefix}" was migrated to version ${at} by another writer; this build knows ${target}; no longer persisting`,
      );
    }
    cache.stopWriting();
    onStop?.();
    return false;
  };
  const stopOverruled = cache.onOverruled((changes) => {
    if (!canAccept(changes)) return;
    for (const [name, value] of changes) {
      if (name === LOCKS_RECORD && value !== undefined) foundLateLocks(cache, value, migrations);
    }
  });
  const stopChanges = cache.subscribe((changes) => {
    const remote = changes.filter((change) => change.origin === 'remote');
    if (remote.length > 0 && cache.writable && canAccept(remote.map(({ name, value }) => [name, value]))) migrate();
    versioned ||= cache.has(VERSION_RECORD);
  });
  return () => {
    stopped = true;
    stopOverruled();
    stopChanges();
  };
}
