import { createContext, createElement, type ReactNode, useContext, useState } from 'react';
import type { LabStore } from '../state/store';
import { trialRestarts } from '../state/trialRestarts';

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
  const count = trialRestarts(store, trialId).resets;
  const [initial] = useState(count);
  return createElement(TrialResetsContext.Provider, { value: count - initial }, children);
}

/** A number that changes each time the trial around the caller is Reset, whether or not its state changed. */
export function useTrialResets(): number {
  return useContext(TrialResetsContext);
}
