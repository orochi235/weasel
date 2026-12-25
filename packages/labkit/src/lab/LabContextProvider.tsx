import type { ReactNode } from 'react';
import {
  type LabCommands,
  LabCommandsContext,
  LabContext,
  type LabContextValue,
} from './LabContext';

/** Props for `<LabContextProvider>`. */
export interface LabContextProviderProps {
  /** The lab, as `useLabContext` returns it below. */
  value: LabContextValue;
  /** The same lab without its `trials`, as `useLabCommands` returns it below. Pass a value that keeps its identity
   *  while only `trials` change, so a reader of the commands does not re-render with every trial's record. Omitted,
   *  `value` itself. */
  commands?: LabCommands;
  children: ReactNode;
}

/**
 * Supplies a lab to what is below it, both as `useLabContext` reads it and as `useLabCommands` does, in one act: a
 * host drawing a lab interface of its own, inside another `<Lab>` or none, gets both hooks naming its lab.
 */
export function LabContextProvider({ value, commands = value, children }: LabContextProviderProps) {
  return (
    <LabCommandsContext.Provider value={commands}>
      <LabContext.Provider value={value}>{children}</LabContext.Provider>
    </LabCommandsContext.Provider>
  );
}
