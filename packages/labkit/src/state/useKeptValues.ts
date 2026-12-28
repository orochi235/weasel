import { createPart } from '@weasel-js/registry';
import type { RecordCache } from '@weasel-js/storage';
import { useContext } from 'react';
import { TrialIdContext } from './context';
import { valueRecord } from './labRecords';
import { PersistenceContext } from './Persistence';
import { decoded, encoded } from './storedValue';
import type { PersistedStateOptions } from './usePersistedState';

/** The values `usePersistedState` keeps, as they stand when asked rather than when last rendered. */
export interface KeptValues {
  /** The value kept under `name`, or undefined where there is none: never set, or deleted with its trial. */
  read<T>(name: string): T | undefined;
  /** Replaces the value kept under `name` with what `next` makes of it. Where there is none it does nothing and
   *  returns false, so work that outlives a trial cannot bring its values back. */
  update<T>(name: string, next: (value: T) => T): boolean;
  /** Keeps `value` under `name`, whether or not one was kept, so a call made after the trial closes brings it back. */
  set<T>(name: string, value: T): void;
  /** Calls `listener` when the value under `name` changes, by any writer, another tab's too, or is deleted. */
  subscribe(name: string, listener: () => void): () => void;
}

const keptIn = createPart((_records: RecordCache) => new Map<string | null, KeptValues>());

function createKeptValues(records: RecordCache, trialId: string | null): KeptValues {
  const read = <T>(name: string): T | undefined => {
    const record = valueRecord(trialId, name);
    return records.has(record) ? (decoded(records.get(record)) as T) : undefined;
  };
  const set = <T>(name: string, value: T): void =>
    records.set(valueRecord(trialId, name), encoded(value));
  return {
    read,
    set,
    update<T>(name: string, next: (value: T) => T): boolean {
      if (!records.has(valueRecord(trialId, name))) return false;
      set(name, next(read<T>(name) as T));
      return true;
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
  if (!records) return null;
  const scopedTo = options.scope === 'lab' ? null : trialId;
  const byTrial = keptIn(records);
  const held = byTrial.get(scopedTo);
  if (held) return held;
  const made = createKeptValues(records, scopedTo);
  byTrial.set(scopedTo, made);
  return made;
}
