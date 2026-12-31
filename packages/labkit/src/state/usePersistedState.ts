import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
} from 'react';
import { LabStoreContext, TrialIdContext } from './context';
import { valueRecord } from './labRecords';
import { PersistenceContext } from './Persistence';
import { readStoredValue, writeStoredValue } from './storedValue';

/** Options for `usePersistedState`. */
export interface PersistedStateOptions {
  /** `'trial'` — the default inside a trial — keeps a value per trial, and
   *  closing the trial deletes it. `'lab'` shares one value across the lab. */
  scope?: 'trial' | 'lab';
}

/**
 * `useState` whose value survives a reload: a widget's open tab, a panel's
 * position. Inside a `<Lab>`, `SingletonExperimentProvider` or `<Persistence>`
 * the value is a record, loaded before first render and re-rendered when
 * another tab changes it. With no provider above it, or a null `name`, it is
 * plain `useState` — so a component can offer optional persistence and still
 * mount anywhere.
 *
 * Values must be structured-clone values; the JSON-backed adapters warn about
 * one JSON would change. Snapshots do not include them.
 */
export function usePersistedState<T>(
  name: string | null | undefined,
  initial: T | (() => T),
  options: PersistedStateOptions = {},
): [T, Dispatch<SetStateAction<T>>] {
  const records = useContext(PersistenceContext);
  const currentTrial = useContext(TrialIdContext);
  const store = useContext(LabStoreContext)?.store;
  const trialId = options.scope === 'lab' ? null : currentTrial;
  const [local, setLocal] = useState(initial);

  const record = records && name != null ? valueRecord(trialId, name) : null;

  const subscribe = useCallback(
    (notify: () => void) =>
      records && record
        ? records.subscribe((changes) => {
            if (changes.some((c) => c.name === record)) notify();
          })
        : () => {},
    [records, record],
  );
  const read = (): T =>
    records && record && records.has(record) ? (readStoredValue<T>(records, record) as T) : local;
  const persisted = useSyncExternalStore(subscribe, read, read);

  const setPersisted = useCallback<Dispatch<SetStateAction<T>>>(
    (next) => {
      if (!records || !record) return;
      writeStoredValue(records, record, store, trialId, () => {
        if (typeof next !== 'function') return next;
        const prev = records.has(record) ? (readStoredValue<T>(records, record) as T) : local;
        return (next as (p: T) => T)(prev);
      });
    },
    [records, record, store, trialId, local],
  );

  return records && record ? [persisted, setPersisted] : [local, setLocal];
}
