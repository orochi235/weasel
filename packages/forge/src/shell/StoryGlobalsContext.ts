import { createContext, useContext, useMemo } from 'react';
import type { StoryGlobals } from '../protocol/messages';
import { effectiveGlobals, type GlobalDeclarations } from './globals';

/** The lab's global values, which a trial's pins override. A change reaches open frames without replacing instruments. */
export const StoryGlobalsContext = createContext<StoryGlobals>({});

/** The workshop's global declarations, which a trial's pins are checked against; none outside a workshop. */
export const GlobalDeclarationsContext = createContext<GlobalDeclarations | undefined>(undefined);

/** The shell config's `trialTheme`: the name of the theme a trial shows at its globals; undefined where none is given. */
export const TrialThemeContext = createContext<((globals: StoryGlobals) => string) | undefined>(undefined);

/** The globals a trial whose config holds `pins` renders under: the lab's, overridden by the pins still offered. */
export function useTrialGlobals(pins: unknown): StoryGlobals {
  const lab = useContext(StoryGlobalsContext);
  const declarations = useContext(GlobalDeclarationsContext);
  return useMemo(() => effectiveGlobals(lab, pins, declarations), [lab, pins, declarations]);
}
