import { createContext, createElement, type ReactNode, useContext, useState } from 'react';
import type { TrialRecord } from '../state/types';

// The records a Reset wrote. A Reset can leave the state as it found it, so its record is the only mark it leaves.
const resetRecords = new WeakSet<TrialRecord>();

/** Marks `record` as written by a Reset of its trial. */
export function markTrialReset(record: TrialRecord): void {
  resetRecords.add(record);
}

/** How many times the trial around a component has been Reset while mounted; `0` outside a trial. */
export const TrialResetsContext = createContext(0);

/** Counts the Resets of the trial holding `record` while it is mounted, one more each time a record a Reset wrote
 *  arrives, and provides the count {@link useTrialResets} reads to `children`. */
export function TrialResets({
  record,
  children,
}: {
  record: TrialRecord;
  children: ReactNode;
}): ReactNode {
  const [seen, setSeen] = useState({ record, count: 0 });
  let current = seen;
  if (seen.record !== record) {
    current = { record, count: seen.count + (resetRecords.has(record) ? 1 : 0) };
    setSeen(current);
  }
  return createElement(TrialResetsContext.Provider, { value: current.count }, children);
}

/** A number that changes each time the trial around the caller is Reset, whether or not its state changed. */
export function useTrialResets(): number {
  return useContext(TrialResetsContext);
}
