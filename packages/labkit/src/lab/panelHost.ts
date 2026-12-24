import { createReflectable, createValueStore, type Reflection } from '@weasel-js/registry';
import { createContext, useContext, useLayoutEffect, useSyncExternalStore } from 'react';
import { panelKey } from '../state/undock';

/** Where an undocked panel's DOM lives. The panel's *content* stays owned by
 *  its trial — it is React-portalled into the host — so a torn-out section
 *  keeps the trial's context, state and subscriptions instead of being rebuilt
 *  as a sibling of the trial it came from. */
export interface PanelHostRegistry {
  set: (key: string, el: HTMLElement | null) => void;
  get: (key: string) => HTMLElement | null;
  subscribe: (fn: () => void) => () => void;
  /** Each key's host element. */
  readonly reflection: Reflection<HTMLElement>;
}

export function createPanelHostRegistry(): PanelHostRegistry {
  const hosts = createReflectable<HTMLElement>({ name: 'panel hosts' });
  return {
    set: (key, el) => {
      if ((hosts.get(key) ?? null) === el) return;
      if (el) hosts.set(key, el);
      else hosts.delete(key);
    },
    get: (key) => hosts.get(key) ?? null,
    subscribe: hosts.subscribe,
    reflection: hosts.reflection,
  };
}

export const PanelHostContext = createContext<PanelHostRegistry | null>(null);

export function usePanelHosts(): PanelHostRegistry | null {
  return useContext(PanelHostContext);
}

/** Which workspace panels can be shown: the keys each mounted trial has a section for now. An undocked panel stored
 *  under any other key has nothing to draw, and nothing to dock it. */
export interface ShownPanels {
  /** Adds `keys` until the returned function takes them back. */
  publish: (keys: readonly string[]) => () => void;
  /** Every key published now; a new set when they change. */
  get: () => ReadonlySet<string>;
  subscribe: (fn: () => void) => () => void;
}

const sameKeys = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean =>
  a.size === b.size && [...a].every((key) => b.has(key));

export function createShownPanels(): ShownPanels {
  const published = new Set<readonly string[]>();
  const shown = createValueStore<ReadonlySet<string>>(new Set(), sameKeys);
  const update = () => shown.set(new Set([...published].flat()));
  return {
    publish: (keys) => {
      const mine = [...keys];
      published.add(mine);
      update();
      return () => {
        published.delete(mine);
        update();
      };
    },
    get: shown.get,
    subscribe: shown.subscribe,
  };
}

export const ShownPanelsContext = createContext<ShownPanels | null>(null);

/** Publishes the panels trial `trialId` can show, one for each of `sectionIds`, while it is mounted. */
export function usePublishPanels(trialId: string, sectionIds: readonly string[]): void {
  const shown = useContext(ShownPanelsContext);
  // By content: the ids are a fresh array on every render.
  const keys = JSON.stringify(sectionIds.map((id) => panelKey(trialId, id)));
  useLayoutEffect(() => shown?.publish(JSON.parse(keys) as string[]), [shown, keys]);
}

const NONE: ReadonlySet<string> = new Set();
const NO_SUBSCRIBE = () => () => {};

/** The panels the mounted trials can show now. */
export function useShownPanels(): ReadonlySet<string> {
  const shown = useContext(ShownPanelsContext);
  const get = shown?.get ?? (() => NONE);
  return useSyncExternalStore(shown?.subscribe ?? NO_SUBSCRIBE, get, get);
}
