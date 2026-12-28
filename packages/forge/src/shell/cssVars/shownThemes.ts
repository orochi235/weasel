import { useContext, useLayoutEffect } from 'react';
import { TrialIdContext } from '@weasel-js/labkit';
import type { StoryGlobals } from '../../protocol/messages';
import { GLOBALS_KEY } from '../globals';
import { TrialThemeContext, useTrialGlobals } from '../StoryGlobalsContext';
import { useSaveRecords } from './cssVarsState';
import { trialSaveKey } from './saveRecords';
import { DEFAULT_THEME, type TrialTheme, useShownTheme } from './trialTheme';

export function useNoteShownTheme(saves: ReturnType<typeof useSaveRecords>, key: string | null, theme: TrialTheme): void {
  useLayoutEffect(() => key === null ? undefined : saves.noteTheme(key, theme), [saves, key, theme]);
}

/**
 * Notes the theme of the story trial this is rendered inside, whose config is `config` and whose story declares
 * `declared`, so a save that lands while another trial has the panel can tell whether this one still shows its theme.
 */
export function useNoteTrialTheme(config: unknown, declared: StoryGlobals | undefined): void {
  const trialId = useContext(TrialIdContext);
  const globals = useTrialGlobals((config as Record<string, unknown> | null | undefined)?.[GLOBALS_KEY], declared);
  const themeOf = useContext(TrialThemeContext);
  useNoteShownTheme(useSaveRecords(), trialId === null ? null : trialSaveKey(trialId), useShownTheme(themeOf?.(globals) ?? DEFAULT_THEME, globals));
}
