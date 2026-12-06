import { openRecords, type RecordCache, type StorageAdapter } from '@weasel-js/storage';
import { createContext, type ReactNode, useEffect, useState } from 'react';
import { labPrefix } from './labRecords';
import { defaultStorage } from './labStorage';
import { useOpenOnce, useWarnIgnoredChange } from './useOpenOnce';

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
  const records = useOpenOnce(async () =>
    openRecords({ storage: storage ?? (await defaultStorage()), prefix: labPrefix(storageKey) }),
  );
  const read = useRead(records);
  // A cache whose first read failed opens unread: a value shown and edited before it lands would
  // queue a write over the stored one.
  if (!records || !(read || records.writable)) return <>{fallback}</>;
  return <PersistenceContext.Provider value={records}>{children}</PersistenceContext.Provider>;
}

/** Whether `records` has been read, once its read lands. */
function useRead(records: RecordCache | null): boolean {
  const [read, setRead] = useState(false);
  useEffect(() => {
    if (!records) return;
    let live = true;
    void records.whenRead().then(() => {
      if (live) setRead(true);
    });
    return () => {
      live = false;
    };
  }, [records]);
  return read;
}
