import { useContext, useMemo } from 'react';
import { TrialIdContext } from './context';
import { valueRecord } from './labRecords';
import { PersistenceContext } from './Persistence';
import type { PersistedStateOptions } from './usePersistedState';

/** The values `usePersistedState` keeps, as they stand when asked rather than when last rendered. */
export interface KeptValues {
  /** The value kept under `name`, or undefined where there is none: never set, or deleted with its trial. */
  read<T>(name: string): T | undefined;
  /** Replaces the value kept under `name` with what `next` makes of it. Where there is none it does nothing and
   *  returns false, so work that outlives a trial cannot bring its values back. */
  update<T>(name: string, next: (value: T) => T): boolean;
}

/**
 * The values `usePersistedState` keeps in this scope, for a callback that can run after its component unmounts or its
 * trial closes. Null with nothing above it to keep them.
 */
export function useKeptValues(options: PersistedStateOptions = {}): KeptValues | null {
  const records = useContext(PersistenceContext);
  const trialId = useContext(TrialIdContext);
  const scopedTo = options.scope === 'lab' ? null : trialId;
  return useMemo(() => {
    if (!records) return null;
    const read = <T>(name: string): T | undefined => {
      const record = valueRecord(scopedTo, name);
      return records.has(record) ? (records.get(record) as T) : undefined;
    };
    return {
      read,
      update<T>(name: string, next: (value: T) => T): boolean {
        const record = valueRecord(scopedTo, name);
        if (!records.has(record)) return false;
        records.set(record, next(records.get(record) as T));
        return true;
      },
    };
  }, [records, scopedTo]);
}
