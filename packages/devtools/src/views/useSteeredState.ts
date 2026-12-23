/** A root's state and its overlay switches, for the tabs that steer them. */
import { useState } from 'react';
import { DEBUG_FEATURES, type DebugFeature } from '@weasel-js/core';
import type { DevtoolsClient } from '../client';
import { REREAD_MS, usePoll, useRootQuery, type RootQuery } from '../hooks';
import type { DevtoolsArea, DevtoolsRootState } from '../protocol';

/** A flag the panel sent the page, shown in place of the page's own until a read made after it settled comes back. */
interface OverlayWrite { readonly on: boolean; settled: boolean }

const NO_WRITES: ReadonlyMap<string, OverlayWrite> = new Map();

export interface SteeredState {
  state: RootQuery<{ snapshot: DevtoolsRootState }>;
  /** The flags on, as last requested where the page has not answered yet. */
  overlays: readonly DebugFeature[];
  /** Turn on exactly `on`, sending only the flags that change. */
  setOverlays(on: readonly string[]): void;
}

/** The root's state, re-read on notices of `areas` and on a poll, with the overlay flags as last requested laid over the
 *  page's, so each press builds on the one before. */
export function useSteeredState(client: DevtoolsClient, rootId: string, areas: readonly DevtoolsArea[]): SteeredState {
  const [writes, setWrites] = useState(NO_WRITES);
  const state = useRootQuery(client, rootId, areas, async () => {
    const acknowledged = [...writes].filter(([, write]) => write.settled);
    const snapshot = await client.request(rootId, { type: 'get-state' });
    return { snapshot, acknowledged };
  });
  usePoll(state.refresh, REREAD_MS, true);
  const [shown, setShown] = useState({ client, rootId, data: state.data });
  if (shown.client !== client || shown.rootId !== rootId) {
    setShown({ client, rootId, data: undefined });
    setWrites(NO_WRITES);
  } else if (shown.data !== state.data) {
    setShown({ client, rootId, data: state.data });
    const done = (state.data?.acknowledged ?? []).filter(([flag, write]) => writes.get(flag) === write).map(([flag]) => flag);
    if (done.length > 0) setWrites(new Map([...writes].filter(([flag]) => !done.includes(flag))));
  }

  const overlays = DEBUG_FEATURES.filter((flag) => writes.get(flag)?.on ?? state.data?.snapshot.overlays[flag] === true);
  const setOverlays = (on: readonly string[]): void => {
    const changed = DEBUG_FEATURES.filter((flag) => on.includes(flag) !== overlays.includes(flag));
    if (changed.length === 0) return;
    const sent = changed.map((flag): [DebugFeature, OverlayWrite] => [flag, { on: on.includes(flag), settled: false }]);
    setWrites((prev) => new Map([...prev, ...sent]));
    const settled = (): void => {
      for (const [, write] of sent) write.settled = true;
      state.refresh();
    };
    client.request(rootId, { type: 'set-overlays', overlays: Object.fromEntries(sent.map(([flag, { on }]) => [flag, on])) })
      .then(settled, settled);
  };
  return { state, overlays, setOverlays };
}
