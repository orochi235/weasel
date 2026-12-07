import { createPart } from '@weasel-js/registry';
import {
  createDefaultStorage,
  createIndexedDbAdapter,
  type OwnedRecordCache,
  openRecords,
  type StorageAdapter,
} from '@weasel-js/storage';

/** IndexedDB under labkit's own database, where every lab before
 *  `@weasel-js/storage` existed kept its records. */
export const labIndexedDbAdapter: StorageAdapter = createIndexedDbAdapter({ database: 'labkit' });

/** What a lab given only a `storageKey` persists to: IndexedDB, or
 *  localStorage — with a warning — where IndexedDB will not open. */
export const { defaultStorage, resetDefaultStorage } = createDefaultStorage(
  labIndexedDbAdapter,
  'IndexedDB',
);

interface Shared {
  opening: Promise<OwnedRecordCache>;
  holders: number;
}

/** The record caches open now on a storage, by prefix. */
const sharedOn = createPart((_storage: StorageAdapter) => new Map<string, Shared>());

/**
 * The records under `prefix` on `storage`, in one cache every holder on the page shares — a lab and a
 * `<Persistence>` given its key — so each sees what the others write: an adapter reports only other
 * adapters' writes. Each holder's `close` sends what is queued; the last one's closes the cache.
 */
export async function holdRecords(
  storage: StorageAdapter,
  prefix: string,
): Promise<OwnedRecordCache> {
  const byPrefix = sharedOn(storage);
  const entry = byPrefix.get(prefix) ?? { opening: openRecords({ storage, prefix }), holders: 0 };
  byPrefix.set(prefix, entry);
  entry.holders += 1;
  let cache: OwnedRecordCache;
  try {
    cache = await entry.opening;
  } catch (error) {
    entry.holders -= 1;
    if (entry.holders === 0 && byPrefix.get(prefix) === entry) byPrefix.delete(prefix);
    throw error;
  }
  let released = false;
  const close = async (): Promise<boolean> => {
    if (!released) {
      released = true;
      entry.holders -= 1;
      if (entry.holders === 0 && byPrefix.get(prefix) === entry) byPrefix.delete(prefix);
    }
    return entry.holders === 0 ? cache.close() : cache.flush();
  };
  return Object.create(cache, { close: { value: close } }) as OwnedRecordCache;
}
