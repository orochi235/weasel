import { useSyncExternalStore } from 'react';
import type { CssOverrides } from './overrides';
import { useVarsSession } from './varsSession';

/** The CSS variable overrides the trial this is rendered inside shows: its edits, with any drag under way over them. */
export function useCssOverrides(): CssOverrides {
  const session = useVarsSession();
  const read = () => session.shown().state.overrides;
  return useSyncExternalStore(session.subscribe, read, read);
}
