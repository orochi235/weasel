import { createContext, createElement, type ReactNode, useContext, useRef } from 'react';
import type { TrialRecord } from '../state/types';

// The records a Reset wrote. A Reset can leave the state as it found it, so its record is the only mark it leaves.
const resetRecords = new WeakSet<TrialRecord>();

/** Marks `record` as written by a Reset of its trial. */
export function markTrialReset(record: TrialRecord): void {
  resetRecords.add(record);
}

const TrialResetsContext = createContext(0);

/** Counts the Resets of the trial holding `record` while it is mounted, one more each time a record a Reset wrote
 *  arrives, and provides the count {@link useTrialResets} reads to `children`. */
export function TrialResets({
  record,
  children,
}: {
  record: TrialRecord;
  children: ReactNode;
}): ReactNode {
  const seen = useRef({ record, count: 0 });
  if (seen.current.record !== record) {
    seen.current = { record, count: seen.current.count + (resetRecords.has(record) ? 1 : 0) };
  }
  return createElement(TrialResetsContext.Provider, { value: seen.current.count }, children);
}

/** A number that changes each time the trial around the caller is Reset, whether or not its state changed. */
export function useTrialResets(): number {
  return useContext(TrialResetsContext);
}
