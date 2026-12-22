import { createPart } from '@weasel-js/registry';
import { createContext, createElement, type ReactNode, useContext, useState } from 'react';
import type { LabStore } from '../state/store';

/** How many times each trial of a store has been Reset, by its id. */
const resetsOf = createPart((_store: LabStore) => new Map<string, number>());

function resetCount(store: LabStore, id: string): number {
  return resetsOf(store).get(id) ?? 0;
}

export function markTrialReset(store: LabStore, id: string): void {
  resetsOf(store).set(id, resetCount(store, id) + 1);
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
