import { useContext, useLayoutEffect } from 'react';
import { TrialIdContext } from '@weasel-js/labkit';
import type { StoryGlobals } from '../../protocol/messages';
import { GLOBALS_KEY } from '../globals';
import { TrialThemeContext, useTrialGlobals } from '../StoryGlobalsContext';
import { trialSaveKey } from './saveRecords';
import { DEFAULT_THEME, type TrialTheme, useShownTheme } from './trialTheme';

/** What each trial shows, by save key, as each mounted reader of it last rendered. */
const shown = new Map<string, readonly { readonly theme: TrialTheme }[]>();

/** The theme and axis values the trial of `key` shows now; undefined where neither it nor its panel is mounted. */
export const shownThemeOf = (key: string): TrialTheme | undefined => shown.get(key)?.at(-1)?.theme;

/** Keeps {@link shownThemeOf} `key` at `theme` while mounted. */
export function useNoteShownTheme(key: string | null, theme: TrialTheme): void {
  // A layout effect, so a save landing right after a render reads what that render shows.
  useLayoutEffect(() => {
    if (key === null) return;
    const noted = { theme };
    shown.set(key, [...(shown.get(key) ?? []), noted]);
    return () => {
      const rest = (shown.get(key) ?? []).filter((other) => other !== noted);
      if (rest.length > 0) shown.set(key, rest);
      else shown.delete(key);
    };
  }, [key, theme]);
}

/**
 * Notes the theme of the story trial this is rendered inside, whose config is `config` and whose story declares
 * `declared`, so a save that lands while another trial has the panel can tell whether this one still shows its theme.
 */
export function useNoteTrialTheme(config: unknown, declared: StoryGlobals | undefined): void {
  const trialId = useContext(TrialIdContext);
  const globals = useTrialGlobals((config as Record<string, unknown> | null | undefined)?.[GLOBALS_KEY], declared);
  const themeOf = useContext(TrialThemeContext);
  useNoteShownTheme(trialId === null ? null : trialSaveKey(trialId), useShownTheme(themeOf?.(globals) ?? DEFAULT_THEME, globals));
}
