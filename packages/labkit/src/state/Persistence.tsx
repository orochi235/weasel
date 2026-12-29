import type { RecordCache, StorageAdapter } from '@weasel-js/storage';
import { createContext, type ReactNode } from 'react';
import { labPrefix } from './labRecords';
import { defaultStorage, holdRecords } from './labStorage';
import { useOpenOnce, useWarnIgnoredChange } from './useOpenOnce';
import { useRead } from './useRead';

/** The records `usePersistedState` reads and writes. `<Lab>`,
 *  `SingletonExperimentProvider` and `<Persistence>` provide one. */
export const PersistenceContext = createContext<RecordCache | null>(null);

/** Props for `<Persistence>`. */
export interface PersistenceProps {
  /** Names the records, as `<Lab storageKey>` does. A lab and a
   *  `<Persistence>` given the same key share lab-scoped values. */
  storageKey: string;
  /** Default: IndexedDB, or localStorage where IndexedDB will not open. */
  storage?: StorageAdapter;
  /** Rendered until the records have loaded. Default: nothing. */
  fallback?: ReactNode;
  children: ReactNode;
}

/** Persisted values for a page with no lab: `usePersistedState` below it keeps
 *  what it holds across a reload. Both props are read once, at mount. */
export function Persistence({ storageKey, storage, fallback = null, children }: PersistenceProps) {
  useWarnIgnoredChange('<Persistence>', { storageKey, storage });
  const opened = useOpenOnce(async () => {
    const records = await holdRecords(storage ?? (await defaultStorage()), labPrefix(storageKey));
    return {
      records,
      readAtOpen: records.writable,
      whenRead: records.whenRead,
      close: records.close,
    };
  });
  const read = useRead(opened);
  if (!opened || !read) return <>{fallback}</>;
  return (
    <PersistenceContext.Provider value={opened.records}>{children}</PersistenceContext.Provider>
  );
}
