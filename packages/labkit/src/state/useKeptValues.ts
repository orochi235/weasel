import { createPart } from '@weasel-js/registry';
import type { RecordCache } from '@weasel-js/storage';
import { useContext } from 'react';
import { LabStoreContext, TrialIdContext } from './context';
import { valueRecord } from './labRecords';
import { PersistenceContext } from './Persistence';
import type { LabStore } from './store';
import { readStoredValue, writeStoredValue } from './storedValue';
import type { PersistedStateOptions } from './usePersistedState';

/** The values `usePersistedState` keeps, as they stand when asked rather than when last rendered. */
export interface KeptValues {
  /** The value kept under `name`, or undefined where there is none: never set, or deleted with its trial. */
  read<T>(name: string): T | undefined;
  /** Replaces the value kept under `name` with what `next` makes of it. Where there is none it does nothing and
   *  returns false, so work that outlives a trial cannot bring its values back. */
  update<T>(name: string, next: (value: T) => T): boolean;
  /** Keeps `value` under `name` while its scope is open, whether or not one was already kept. */
  set<T>(name: string, value: T): void;
  /** Calls `listener` when the value under `name` changes, by any writer, another tab's too, or is deleted. */
  subscribe(name: string, listener: () => void): () => void;
}

const keptIn = createPart((_records: RecordCache) =>
  createPart((_scope: RecordCache | LabStore) => new Map<string | null, KeptValues>()),
);

function createKeptValues(
  records: RecordCache,
  trialId: string | null,
  store: LabStore | undefined,
): KeptValues {
  const read = <T>(name: string): T | undefined => {
    const record = valueRecord(trialId, name);
    return readStoredValue<T>(records, record);
  };
  return {
    read,
    set(name, value) {
      writeStoredValue(records, valueRecord(trialId, name), store, trialId, () => value);
    },
    update<T>(name: string, next: (value: T) => T): boolean {
      const record = valueRecord(trialId, name);
      return (
        records.has(record) &&
        writeStoredValue(records, record, store, trialId, () =>
          next(readStoredValue<T>(records, record) as T),
        )
      );
    },
    subscribe(name, listener) {
      const record = valueRecord(trialId, name);
      return records.subscribe((changes) => {
        if (changes.some((change) => change.name === record)) listener();
      });
    },
  };
}

/**
 * The values `usePersistedState` keeps in this scope, for a callback that can run after its component unmounts or its
 * trial closes. Null with nothing above it to keep them. Every component in one scope is given the same object, so it
 * can key what they share.
 */
export function useKeptValues(options: PersistedStateOptions = {}): KeptValues | null {
  const records = useContext(PersistenceContext);
  const trialId = useContext(TrialIdContext);
  const store = useContext(LabStoreContext)?.store;
  if (!records) return null;
  const scopedTo = options.scope === 'lab' ? null : trialId;
  const byTrial = keptIn(records)(scopedTo === null ? records : (store ?? records));
  const held = byTrial.get(scopedTo);
  if (held) return held;
  const made = createKeptValues(records, scopedTo, store);
  byTrial.set(scopedTo, made);
  return made;
}
