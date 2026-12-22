import { createContext, createElement, type ReactNode, useContext, useState } from 'react';
import type { LabStore } from '../state/store';

const resets = new WeakMap<LabStore, Map<string, number>>();

function resetCount(store: LabStore, id: string): number {
  return resets.get(store)?.get(id) ?? 0;
}

export function markTrialReset(store: LabStore, id: string): void {
  let counts = resets.get(store);
  if (!counts) {
    counts = new Map();
    resets.set(store, counts);
  }
  counts.set(id, resetCount(store, id) + 1);
}

/** How many times the trial around a component has been Reset while mounted; `0` outside a trial. */
export const TrialResetsContext = createContext(0);

export function TrialResets({
  store,
  trialId,
  children,
}: {
  store: LabStore;
  trialId: string;
  children: ReactNode;
}): ReactNode {
  const count = resetCount(store, trialId);
  const [initial] = useState(count);
  return createElement(TrialResetsContext.Provider, { value: count - initial }, children);
}

/** A number that changes each time the trial around the caller is Reset, whether or not its state changed. */
export function useTrialResets(): number {
  return useContext(TrialResetsContext);
}
