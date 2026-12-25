import { createContext, useContext, useMemo } from 'react';
import type { StoryGlobals } from '../protocol/messages';
import { effectiveGlobals, type GlobalDeclarations, withStoryGlobals } from './globals';

/** The lab's global values, which a trial's pins override. A change reaches open frames without replacing instruments. */
export const StoryGlobalsContext = createContext<StoryGlobals>({});

/** The workshop's global declarations, which a trial's pins are checked against; none outside a workshop. */
export const GlobalDeclarationsContext = createContext<GlobalDeclarations | undefined>(undefined);

/** The shell config's `trialTheme`: the name of the theme a trial shows at its globals; undefined where none is given. */
export const TrialThemeContext = createContext<((globals: StoryGlobals) => string) | undefined>(undefined);

/**
 * The lab's globals under a trial whose config holds `pins`: the lab's, overridden by the pins still offered. This is
 * not what its story renders under, which {@link useTrialGlobals} gives; a comparison resolves over it.
 */
export function usePinnedGlobals(pins: unknown): StoryGlobals {
  const lab = useContext(StoryGlobalsContext);
  const declarations = useContext(GlobalDeclarationsContext);
  return useMemo(() => effectiveGlobals(lab, pins, declarations), [lab, pins, declarations]);
}

/**
 * The globals a story renders under in a trial whose config holds `pins`: the lab's, overridden by the pins still
 * offered, then by the globals the story itself declares, `declared`. A lens copy passes its comparison's globals as
 * `base`, which stand in for the lab's and the pins. Every reader of a story's globals asks here, so the trial, its
 * host, its answers and its copies agree.
 */
export function useTrialGlobals(pins: unknown, declared: StoryGlobals | undefined, base?: StoryGlobals): StoryGlobals {
  const pinned = usePinnedGlobals(pins);
  const under = base ?? pinned;
  return useMemo(() => withStoryGlobals(under, declared), [under, declared]);
}
