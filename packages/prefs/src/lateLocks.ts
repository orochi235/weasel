// The locks a session makes and takes back in a layer whose storage has not
// been read. A layer's locks are one record, so the list written before the
// read lands would go over the one stored, and lose what the session never named.

import type { RecordCache } from '@weasel-js/storage';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import { locksIn } from './layers';
import { migrated, type PrefsMigration } from './migrated';
import { isStampedRecord, stampRecord } from './stamp';

/** What is known of a lock record written to a cache that was not read. */
interface Late {
  /** The paths unlocked since the cache opened. */
  unlocked: ReadonlySet<string>;
  /** Those its storage turned out to lock. */
  stored: readonly string[];
}
const lates = new WeakMap<object, Late>();
const lateIn = (cache: Pick<RecordCache, 'get'>): Late | undefined => lates.get(cache.get(LOCKS_RECORD) as object);

/** Stores `locks`, which `unlocked` was just taken from, in a cache that is not read: a list to put together with the one
 *  its storage turns out to hold. An empty one is a record too, since what was unlocked may be stored there. */
export function storeLateLocks(cache: Pick<RecordCache, 'get' | 'set'>, locks: readonly string[], unlocked: readonly string[], version: number): void {
  const before = lateIn(cache)?.unlocked ?? [];
  const record = stampRecord(locks, version);
  lates.set(record, { unlocked: new Set([...before, ...unlocked].filter((path) => !locks.includes(path))), stored: [] });
  cache.set(LOCKS_RECORD, record);
}

/** Takes note of `stored`, the lock record the storage of `cache` turned out to hold, at `version` where it carries no stamp:
 *  called as the read lands, while the version record is still the one stored. */
export function foundLateLocks(cache: Pick<RecordCache, 'get' | 'set'>, stored: unknown, migrations: readonly PrefsMigration[], version = cache.get(VERSION_RECORD)): void {
  const late = lateIn(cache);
  if (!late) return;
  // Put back, a list from a newer build stops the layer saving, as any such record does.
  if (isStampedRecord(stored) && stored.$at > migrations.length) cache.set(LOCKS_RECORD, stored);
  // Why it could not be migrated is told of with the layer's other records.
  else late.stored = locksIn(migrated([[LOCKS_RECORD, stored]], version, migrations, () => {}));
}

/** Whether `record`, one being written, is a lock record from before its storage was read, which lacks the locks stored there. */
export const isLateLocks = (record: unknown): boolean => lates.has(record as object);

/** Takes note that the storage of `cache` locks `stored`, paths of this build's version. */
export function noteStoredLocks(cache: Pick<RecordCache, 'get'>, stored: readonly string[]): void {
  const late = lateIn(cache);
  if (late) late.stored = stored;
}

/** Puts the locks this session stored in `cache` before it was read together with those its storage held. Answers whether
 *  there were any to put. */
export function settleLateLocks(cache: Pick<RecordCache, 'get' | 'set' | 'delete'>, version: number): boolean {
  const late = lateIn(cache);
  if (!late) return false;
  const locks = new Set([...late.stored.filter((path) => !late.unlocked.has(path)), ...locksIn(cache)]);
  if (locks.size === 0) cache.delete(LOCKS_RECORD);
  else cache.set(LOCKS_RECORD, stampRecord([...locks], version));
  return true;
}
