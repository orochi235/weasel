import { createReflectable, type Reflection } from '@weasel-js/registry';
import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import type { AnnotationMeaning, AnnotationsApi } from '../types';

/** One trial's store, as the lab's registry holds it. */
export interface LabMarkEntry {
  trialId: string;
  store: AnnotationsApi;
  /** The trial's instrument's vocabulary as it is now. */
  meaning: () => AnnotationMeaning | undefined;
}

/** Every open trial's marks, for chrome that works across trials: the lab's options palette restyles a selection
 *  wherever it was made. */
export interface LabMarkStores {
  /** Each trial's store. The same array until one comes or goes. */
  list(): readonly AnnotationsApi[];
  /** Each trial's store with its trial. The same array until one comes or goes. */
  entries(): readonly LabMarkEntry[];
  /** Add a trial's store, with where to read its vocabulary; returns its removal. Stores registered under one trial
   *  id stack, newest live. */
  register(
    trialId: string,
    store: AnnotationsApi,
    meaning?: () => AnnotationMeaning | undefined,
  ): () => void;
  /** Fires when a store comes or goes, and on every change any of them reports. */
  subscribe(fn: () => void): () => void;
  /** Counts the notifications `subscribe` has sent. */
  version(): number;
  /** Each trial's store, by trial id. */
  readonly reflection: Reflection<AnnotationsApi>;
}

const NO_MEANING = (): undefined => undefined;

interface Registration {
  trialId: string;
  store: AnnotationsApi;
  meaning: () => AnnotationMeaning | undefined;
}

/** A registry of trials' mark stores. */
export function createLabMarkStores(): LabMarkStores {
  const stores = createReflectable<AnnotationsApi>({ name: 'mark stores', layered: true });
  /** Relisted when a store comes or goes, not when one reports a change, so the list keeps its identity. */
  let listed: readonly AnnotationsApi[] = [];
  let entries: readonly LabMarkEntry[] = [];
  /** Every live registration, oldest first. A vocabulary belongs to the registration that brought it, so a store
   *  registered again, or twice at once, reads the one its live registration passed. */
  let live: readonly Registration[] = [];
  const meaningOf = (
    trialId: string,
    store: AnnotationsApi,
  ): (() => AnnotationMeaning | undefined) => {
    for (let i = live.length - 1; i >= 0; i--) {
      const r = live[i];
      if (r?.trialId === trialId && r.store === store) return r.meaning;
    }
    return NO_MEANING;
  };
  const change = (write: () => void): void => {
    stores.batch(() => {
      write();
      entries = stores.entries().map((e) => ({
        trialId: e.key,
        store: e.value,
        meaning: meaningOf(e.key, e.value),
      }));
      listed = entries.map((e) => e.store);
    });
  };
  return {
    list: () => listed,
    entries: () => entries,
    register(trialId, store, meaning) {
      const record: Registration = { trialId, store, meaning: meaning ?? NO_MEANING };
      const off = store.subscribe(stores.bump);
      let release = (): void => {};
      change(() => {
        live = [...live, record];
        release = stores.push(trialId, store);
      });
      let released = false;
      return () => {
        if (released) return;
        released = true;
        off();
        change(() => {
          live = live.filter((r) => r !== record);
          release();
        });
      };
    },
    subscribe: stores.subscribe,
    version: stores.getVersion,
    reflection: stores.reflection,
  };
}

export const LabMarkStoresContext = createContext<LabMarkStores | null>(null);

/** Put this trial's marks in the lab's registry while it is mounted. Does nothing outside a lab, or with no store. */
export function useRegisterTrialMarks(
  trialId: string,
  store: AnnotationsApi | null,
  meaning?: () => AnnotationMeaning | undefined,
): void {
  const registry = useContext(LabMarkStoresContext);
  useEffect(
    () => (registry && store ? registry.register(trialId, store, meaning) : undefined),
    [registry, trialId, store, meaning],
  );
}

const NOTHING = () => () => {};

const NO_ENTRIES: readonly LabMarkEntry[] = [];

/** The lab's trials' mark stores, each with its trial, re-rendering the caller on any change to any of them. */
export function useLabMarkStores(): readonly LabMarkEntry[] {
  const registry = useContext(LabMarkStoresContext);
  useSyncExternalStore(
    registry ? registry.subscribe : NOTHING,
    () => registry?.version() ?? 0,
    () => 0,
  );
  return registry?.entries() ?? NO_ENTRIES;
}
