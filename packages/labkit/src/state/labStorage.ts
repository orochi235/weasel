import { createPart } from '@weasel-js/registry';
import {
  createDefaultStorage,
  createIndexedDbAdapter,
  type OwnedRecordCache,
  openRecords,
  type StorageAdapter,
} from '@weasel-js/storage';
import { type SharedRecords, shareRecords } from './sharedRecords';

/** IndexedDB under labkit's own database, where every lab before
 *  `@weasel-js/storage` existed kept its records. */
export const labIndexedDbAdapter: StorageAdapter = createIndexedDbAdapter({ database: 'labkit' });

const fallback = createDefaultStorage(labIndexedDbAdapter, 'IndexedDB');
/** What a lab given only a `storageKey` persists to: IndexedDB, or
 *  localStorage — with a warning — where IndexedDB will not open. */
export const defaultStorage: () => Promise<StorageAdapter> = fallback.defaultStorage;
/** Forget the storage {@link defaultStorage} settled on, so the next call opens afresh (tests only). */
export const resetDefaultStorage: () => void = fallback.resetDefaultStorage;

interface Shared {
  opening: Promise<SharedRecords>;
  holders: number;
}

/** The record caches open now on a storage by prefix. */
const sharedOn = createPart((_storage: StorageAdapter) => new Map<string, Shared>());

/**
 * The records under `prefix` on `storage`, in one cache every holder on the page shares — a lab and a
 * `<Persistence>` given its key — so each sees what the others write, as another tab's writes: an adapter reports
 * only other adapters' writes. Each holder's `close` sends what is queued and ends that holder; the last one's closes
 * the cache.
 */
export async function holdRecords(
  storage: StorageAdapter,
  prefix: string,
): Promise<OwnedRecordCache> {
  const byPrefix = sharedOn(storage);
  const entry = byPrefix.get(prefix) ?? {
    opening: openRecords({ storage, prefix }).then(shareRecords),
    holders: 0,
  };
  byPrefix.set(prefix, entry);
  const forget = (): void => {
    if (byPrefix.get(prefix) === entry) byPrefix.delete(prefix);
  };
  entry.holders += 1;
  let shared: SharedRecords;
  try {
    shared = await entry.opening;
  } catch (error) {
    entry.holders -= 1;
    if (entry.holders === 0) forget();
    throw error;
  }
  const { cache, hold } = shared;
  return hold(() => {
    entry.holders -= 1;
    if (entry.holders > 0) return cache.flush();
    forget();
    return cache.close();
  });
}
