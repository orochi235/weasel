import { useStableByContent } from '@weasel-js/react';
import type { ReactNode } from 'react';
import { shallow } from 'zustand/shallow';
import { LabCommandsContext, LabContext, type LabContextValue } from './LabContext';

/** Props for `<LabContextProvider>`. */
export interface LabContextProviderProps {
  /** The lab, as `useLabContext` returns it below. */
  value: LabContextValue;
  children: ReactNode;
}

/**
 * Supplies a lab to what is below it, both as `useLabContext` reads it and as `useLabCommands` does, in one act: a
 * host drawing a lab interface of its own, inside another `<Lab>` or none, gets both hooks naming its lab.
 */
export function LabContextProvider({ value, children }: LabContextProviderProps) {
  const { trials: _trials, ...fields } = value;
  const commands = useStableByContent(fields, shallow);
  return (
    <LabCommandsContext.Provider value={commands}>
      <LabContext.Provider value={value}>{children}</LabContext.Provider>
    </LabCommandsContext.Provider>
  );
}
