import type { StorageAdapter } from '@weasel-js/storage';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand/react';
import { LabStoreProvider, TrialIdProvider } from './context';
import { defaultStorage } from './labStorage';
import { openLab } from './openLabStore';
import { PersistenceContext } from './Persistence';
import type { LabStore } from './store';
import { useOpenOnce, useWarnIgnoredChange } from './useOpenOnce';
import { useRead } from './useRead';

const SINGLETON_INSTRUMENT = '__singleton__';

/** Props for `<SingletonExperimentProvider>`. */
export interface SingletonExperimentProviderProps<TS, TC> {
  /** Stable id for the synthetic trial; also doubles as the
   *  TrialIdContext value. Read once, at mount. */
  id: string;
  initialConfig: TC;
  initialState: TS;
  storageKey: string;
  /** Default: IndexedDB, or localStorage where IndexedDB will not open. */
  storage?: StorageAdapter;
  /** Rendered until the stored experiment has loaded, which waits for storage that cannot be read yet.
   *  Default: nothing. */
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * One-trial `<Lab>` substitute for single-screen experiments. Mounts
 * a `LabStoreProvider` + `TrialIdProvider` with one synthetic
 * trial, so `useTrialState` works without going through the
 * full `<Lab instruments={...}>` runtime. `id`, `storageKey`, `storage`,
 * `initialConfig` and `initialState` are read once, at mount.
 */
export function SingletonExperimentProvider<TS, TC>({
  id,
  initialConfig,
  initialState,
  storage,
  storageKey,
  fallback = null,
  children,
}: SingletonExperimentProviderProps<TS, TC>) {
  useWarnIgnoredChange('<SingletonExperimentProvider>', { id, storageKey, storage });
  const trialId = useRef(id).current;
  const [seed] = useState(() => (store: LabStore) => {
    if (store.getState().trials.some((w) => w.id === trialId)) return;
    store.getState().addTrial({
      id: trialId,
      instrumentName: SINGLETON_INSTRUMENT,
      config: initialConfig,
      state: initialState,
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
  });
  const opened = useOpenOnce(async () => {
    const lab = await openLab({ storageKey, storage: storage ?? (await defaultStorage()) });
    seed(lab.store);
    return lab;
  });
  const read = useRead(opened, opened?.readAtOpen ?? false);
  if (!opened || !read) return <>{fallback}</>;
  return (
    <LabStoreProvider store={opened.store}>
      <PersistenceContext.Provider value={opened.records}>
        <TrialIdProvider trialId={trialId}>
          <WhileTrialHeld store={opened.store} trialId={trialId} seed={seed} fallback={fallback}>
            {children}
          </WhileTrialHeld>
        </TrialIdProvider>
      </PersistenceContext.Provider>
    </LabStoreProvider>
  );
}

/** `children` while the store holds the singleton's trial. Removed, through the store or by another tab,
 *  the trial is added again as a reload would, with `fallback` shown meanwhile. */
function WhileTrialHeld({
  store,
  trialId,
  seed,
  fallback,
  children,
}: {
  store: LabStore;
  trialId: string;
  seed: (store: LabStore) => void;
  fallback: ReactNode;
  children: ReactNode;
}) {
  const held = useStore(store, (s) => s.trials.some((w) => w.id === trialId));
  useEffect(() => {
    if (held) return;
    console.warn(
      `[labkit] SingletonExperimentProvider's trial "${trialId}" was removed; adding it again from its initial config and state`,
    );
    seed(store);
  }, [held, seed, store, trialId]);
  return <>{held ? children : fallback}</>;
}
