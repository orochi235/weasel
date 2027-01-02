import type { OwnedRecordCache } from '@weasel-js/storage';
import { LOCKS_RECORD } from '@weasel-js/prefs-schema';
import { locksIn } from './layers';
import { migratedRecords, type PrefsMigration } from './migrated';
import { stampRecord } from './stamp';

const unlockedBy = new WeakMap<object, ReadonlySet<string>>();

/** The paths unlocked since a cache opened, for the hand-edited storage adapter. */
export const unlockedIn = (record: unknown): Iterable<string> => unlockedBy.get(record as object) ?? [];

/** Apply the session's lock edits to the migrated records when the first read lands. */
export function storeLateLocks(
  cache: Pick<OwnedRecordCache, 'get' | 'edit'>,
  locks: readonly string[],
  unlocked: readonly string[],
  version: number,
  migrations: readonly PrefsMigration[],
): void {
  const removed = new Set([...unlockedIn(cache.get(LOCKS_RECORD)), ...unlocked]);
  for (const path of locks) removed.delete(path);
  const record = stampRecord(locks, version);
  unlockedBy.set(record, removed);
  cache.edit(LOCKS_RECORD, record, {
    key: 'locks',
    onto(records) {
      const migrated = migratedRecords(records, migrations);
      if (!migrated) return records.get(LOCKS_RECORD);
      const merged = new Set(locksIn(migrated).filter((path) => !removed.has(path)));
      for (const path of locks) merged.add(path);
      return merged.size > 0 ? stampRecord([...merged], version) : undefined;
    },
  });
}
