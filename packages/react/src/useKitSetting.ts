import {
  createContext,
  createElement,
  useContext,
  useInsertionEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createStagedKitSettingsStore,
  mergeKitSettings,
  NO_KIT_SETTINGS,
  type KitSettingAt,
  type KitSettingPath,
  type KitSettingsOverrides,
  type KitSettingsStore,
} from './kitSettings';

const EMPTY_SNAPSHOT = new Map<string, unknown>();
const KitSettingsSnapshot = createContext(EMPTY_SNAPSHOT);
const KitSettingsContext = createContext<KitSettingsStore>(NO_KIT_SETTINGS);

/**
 * Set kit settings for everything inside. Nested providers merge: a leaf this
 * one leaves unset reads through to the one above.
 */
export function KitSettingsProvider({ value, children }: { value: KitSettingsOverrides; children?: ReactNode }): ReactNode {
  const parent = useContext(KitSettingsContext);
  const parentSnapshot = useContext(KitSettingsSnapshot);
  const [snapshot, setSnapshot] = useState(() => mergeKitSettings(parentSnapshot, value, EMPTY_SNAPSHOT));
  const nextSnapshot = mergeKitSettings(parentSnapshot, value, snapshot);
  if (nextSnapshot !== snapshot) setSnapshot(nextSnapshot);
  const [store, setStore] = useState(() => ({ parent, store: createStagedKitSettingsStore(value, parent) }));
  if (store.parent !== parent) setStore({ parent, store: createStagedKitSettingsStore(value, parent) });
  // Every commit, not only for a new object: the snapshot above reads what a mutated one holds now.
  // Insertion effects run before every layout effect of the commit, descendants' included, but may not
  // schedule updates; so the value is written here and listeners hear of it in the layout effect.
  useInsertionEffect(() => {
    store.store.stage(value);
  });
  useLayoutEffect(() => {
    store.store.flush();
  });
  return createElement(KitSettingsContext.Provider, { value: store.store },
    createElement(KitSettingsSnapshot.Provider, { value: snapshot }, children));
}

/**
 * The store the nearest provider holds, for code outside React — a gesture
 * recognizer, a canvas action — to read with `get(path)` at the moment it
 * needs a value.
 */
export function useKitSettings(): KitSettingsStore {
  return useContext(KitSettingsContext);
}

/**
 * The setting at `path`, or `undefined` where no provider sets it; the caller
 * falls back to its own constant. Readers update when any effective setting changes.
 */
export function useKitSetting<P extends KitSettingPath>(path: P): KitSettingAt<P> | undefined {
  return useContext(KitSettingsSnapshot).get(path) as KitSettingAt<P> | undefined;
}
