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
  /** Set once the last holder has closed: settles when the cache has sent what it held. */
  closed?: Promise<unknown>;
}

/** The record caches open now on a storage, or still sending their last writes, by prefix. */
const sharedOn = createPart((_storage: StorageAdapter) => new Map<string, Shared>());

/** The cache open under `prefix`, or a new one, read only once the last one's writes have landed. */
function sharedUnder(
  byPrefix: Map<string, Shared>,
  storage: StorageAdapter,
  prefix: string,
): Shared {
  const known = byPrefix.get(prefix);
  if (known && !known.closed) return known;
  const open = (): Promise<SharedRecords> =>
    shareRecords((options) => openRecords({ storage, prefix, ...options }));
  const fresh: Shared = {
    opening: known?.closed ? known.closed.then(open, open) : open(),
    holders: 0,
  };
  byPrefix.set(prefix, fresh);
  return fresh;
}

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
  const entry = sharedUnder(byPrefix, storage, prefix);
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
    let finish!: (sent: Promise<boolean>) => void;
    const sent = new Promise<boolean>((resolve) => {
      finish = resolve;
    });
    entry.closed = sent.then(forget, forget);
    finish(cache.close());
    return sent;
  });
}
