import { useLabContextOptional } from '@weasel-js/labkit';
import { createEmitter } from '@weasel-js/registry';
import { createContext, useContext, useSyncExternalStore } from 'react';
import { routedTrial } from './routedTrial';
import { useRoute } from './useRoute';

/**
 * Which trials the route sync has read the URL's knobs into, once each per story it routes: a trial a deep link opens
 * seeds its state from the config that read leaves, never from its defaults with the link's knobs edited in after.
 */
export interface RouteSync {
  /** Whether the knobs of a route naming `story` have been read into trial `trialId`. */
  hasRead(story: string, trialId: string): boolean;
  /** Says they have, once the config that read wrote is committed. */
  markRead(story: string, trialId: string): void;
  subscribe(listener: () => void): () => void;
  /** Bumped by each `markRead`. */
  version(): number;
}

export function createRouteSync(): RouteSync {
  const read = new Set<string>();
  const changed = createEmitter();
  let version = 0;
  return {
    hasRead: (story, trialId) => read.has(`${story}\n${trialId}`),
    markRead(story, trialId) {
      const key = `${story}\n${trialId}`;
      if (read.has(key)) return;
      read.add(key);
      version += 1;
      changed.emit();
    },
    subscribe: (listener) => changed.subscribe(listener),
    version: () => version,
  };
}

/** The workshop's route sync; none outside a workshop. */
export const RouteSyncContext = createContext<RouteSync | null>(null);

const unsubscribed = () => () => {};
const never = () => 0;

/**
 * Whether trial `trialId` must wait for the URL's knobs before it seeds its state: it is the trial the route's params
 * belong to, and the route sync has not read them into it yet. False outside a workshop, for a trial the route does
 * not own, and once the read is done, so a knob typed into the URL of an open story stays an edit.
 */
export function useRouteHold(trialId: string | null): boolean {
  const sync = useContext(RouteSyncContext);
  const lab = useLabContextOptional();
  const [route] = useRoute();
  useSyncExternalStore(sync?.subscribe ?? unsubscribed, sync?.version ?? never, sync?.version ?? never);
  if (!sync || !lab || trialId === null || route === null) return false;
  return routedTrial(lab.trials, lab.focusedTrialId, route)?.id === trialId && !sync.hasRead(route, trialId);
}
