// The caches open on storage, one for each storage and prefix however many
// layers and stores read it: an adapter doesn't report what is written through
// itself, so two caches over one would never hear of each other's writes.

import { openRecordsSync, openRecordsUnread, type OwnedRecordCache, type StorageAdapter, type SyncStorageAdapter } from '@weasel-js/storage';
import { isHandEdited, openHandEdited } from './handEdited';
import type { OpenedSource } from './layers';
import { runPrefsMigrations, watchPrefsVersion } from './migrate';
import type { PrefsMigration } from './migrated';
import { migratedView, type MigratedView } from './readOnlyCaches';

/** What storage a cache is open on, and how. */
export interface CacheRequest {
  /** The layer it is for, in what is warned of it. */
  name?: string;
  storage: StorageAdapter;
  prefix: string;
  readOnly: boolean;
}

/** A cache held for one layer. */
export interface HeldCache extends OpenedSource {
  /** Whether taking it migrated records, which its next flush sends. */
  migrated: boolean;
}

export interface OpenCaches {
  /** Hold the cache open on what `asked` names, opening it where none is: read on return where its storage can be read at
   *  once. One held to be written to is brought to `migrations`' version and kept there; one that is only read sees them in
   *  memory, and so does one on storage a person edits, until the app writes to it. Letting go of a cache sends what is
   *  queued, and closes it once that has landed and nothing else holds it. */
  hold(asked: CacheRequest, migrations: readonly PrefsMigration[]): HeldCache;
  /** Open the cache ahead of holding it, and wait for it to be read, or for that to fail. */
  read(asked: CacheRequest, migrations: readonly PrefsMigration[]): Promise<void>;
  /** Close every cache, whatever holds it. */
  close(): void;
}

interface Entry {
  cache: OwnedRecordCache;
  holders: number;
  /** How many of them write to it. */
  writers: number;
  /** What those who let go of it asked to have called once nothing is left to send. */
  drained: (() => void)[];
  stopWatch?: () => void;
  stopped?: boolean;
  readers: Set<MigratedView>;
  readCache?: OwnedRecordCache;
}

const canListNow = (storage: StorageAdapter): storage is SyncStorageAdapter => storage.listSync !== undefined;

/** `cache` for one of the stores that share it: closing it sends queued writes and lets go, leaving it open for the others. */
const lent = (cache: OwnedRecordCache, stop: OpenedSource['stop']): OwnedRecordCache => {
  const close = (): Promise<boolean> => {
    const sent = cache.flush();
    stop();
    return sent;
  };
  return new Proxy(cache, { get: (_, key) => (key === 'close' ? close : Reflect.get(cache, key)) });
};

/** `cache` for a layer that never writes to it. Closing it leaves it open. */
const onlyRead = (cache: OwnedRecordCache): OwnedRecordCache =>
  new Proxy(cache, { get: (_, key) => (key === 'writable' ? false : key === 'close' ? () => Promise.resolve(true) : Reflect.get(cache, key)) });

/** With `areLent`, they are shared by several stores, and one closing a cache it holds leaves it open for the rest. Else they
 *  are one store's, and closing one closes it. */
export function createOpenCaches({ areLent }: { areLent: boolean }): OpenCaches {
  const byStorage = new Map<StorageAdapter, Map<string, Entry>>();

  const retire = (storage: StorageAdapter, prefix: string, entry: Entry): void => {
    const byPrefix = byStorage.get(storage);
    if (byPrefix?.get(prefix) === entry) byPrefix.delete(prefix);
    if (byPrefix?.size === 0) byStorage.delete(storage);
    entry.stopWatch?.();
    entry.stopWatch = undefined;
    void entry.readCache?.close();
    void entry.cache.close();
  };
  /** The entry for `asked`, opened where there is none: with `now`, read on return where its storage can be. */
  const entryOf = ({ name, storage, prefix }: CacheRequest, migrations: readonly PrefsMigration[], now: boolean): { entry: Entry; isNew: boolean } => {
    let byPrefix = byStorage.get(storage);
    if (!byPrefix) byStorage.set(storage, (byPrefix = new Map()));
    const open = byPrefix.get(prefix);
    if (open) return { entry: open, isNew: false };
    const onWritesDrained = (): void => {
      for (const drained of entry.drained.splice(0)) drained();
      if (entry.holders === 0) retire(storage, prefix, entry);
      else if (entry.writers === 0) {
        entry.stopWatch?.();
        entry.stopWatch = undefined;
      }
    };
    const openOn = (from: StorageAdapter): OwnedRecordCache =>
      (now && canListNow(from) ? openRecordsSync({ storage: from, prefix }, onWritesDrained) : openRecordsUnread({ storage: from, prefix }, onWritesDrained));
    const cache = isHandEdited(storage) ? openHandEdited(storage, { prefix, layer: name ?? prefix, migrations, open: openOn }) : openOn(storage);
    const entry: Entry = { cache, holders: 0, writers: 0, drained: [], readers: new Set() };
    byPrefix.set(prefix, entry);
    return { entry, isNew: true };
  };

  const readerFor = (entry: Entry, { storage, prefix }: CacheRequest): OwnedRecordCache => {
    if (!entry.stopped) return entry.cache;
    return entry.readCache ??= canListNow(storage) ? openRecordsSync({ storage, prefix }) : openRecordsUnread({ storage, prefix });
  };

  const stopWriter = (entry: Entry, asked: CacheRequest): void => {
    if (entry.stopped) return;
    entry.stopped = true;
    entry.stopWatch?.();
    if (entry.readers.size === 0) return;
    const reader = readerFor(entry, asked);
    for (const view of entry.readers) view.follow(reader);
  };

  return {
    hold: (asked, migrations) => {
      const { entry, isNew } = entryOf(asked, migrations, true);
      const { cache } = entry;
      const isWriter = !asked.readOnly;
      let isHeld = true;
      entry.holders++;
      if (isWriter) entry.writers++;
      const letGo: OpenedSource['stop'] = (drained) => {
        if (!isHeld) return;
        if (drained) entry.drained.push(drained);
        isHeld = false;
        entry.holders--;
        if (isWriter) entry.writers--;
        // What is queued leaves now; once it has all landed, a cache nothing holds is closed.
        void cache.flush();
      };
      try {
        let migrated = false;
        const isEdited = isHandEdited(asked.storage);
        if (isWriter && !isEdited && !entry.stopWatch && !entry.stopped) {
          // Watched before migrations run, so that a peer's version bump during the open's own flush is heard, and unread
          // too: a late read reports its records' version the same way.
          const onStop = () => stopWriter(entry, asked);
          entry.stopWatch = watchPrefsVersion(cache, migrations, onStop);
          migrated = runPrefsMigrations(cache, migrations, { onStop });
        }
        const reader = isWriter || isEdited ? undefined : migratedView(readerFor(entry, asked), migrations);
        if (reader) entry.readers.add(reader);
        const view = reader ?? (isWriter ? cache : onlyRead(cache));
        const stop: OpenedSource['stop'] = (drained) => {
          if (!isWriter) void view.close();
          if (reader && entry.readers.delete(reader) && entry.readers.size === 0) {
            void entry.readCache?.close();
            entry.readCache = undefined;
          }
          letGo(drained);
        };
        return { cache: areLent ? lent(view, stop) : view, stop, migrated };
      } catch (error) {
        if (isWriter && entry.writers === 1) {
          entry.stopWatch?.();
          entry.stopWatch = undefined;
        }
        letGo();
        // At once: another open in this tick must not find it.
        if (isNew) retire(asked.storage, asked.prefix, entry);
        throw error;
      }
    },
    read: async (asked, migrations) => void (await entryOf(asked, migrations, false).entry.cache.read()),
    close: () => {
      for (const [storage, byPrefix] of [...byStorage]) for (const [prefix, entry] of [...byPrefix]) retire(storage, prefix, entry);
    },
  };
}
