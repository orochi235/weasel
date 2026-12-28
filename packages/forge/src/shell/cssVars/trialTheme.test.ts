import { act, renderHook } from '@testing-library/react';
import { THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { afterEach, expect, it } from 'vitest';
import { DEFAULT_THEME, forgetWritten, noteGenerated, useTrialTheme } from './trialTheme';

afterEach(forgetWritten);

it("shows a save that lands from another trial in a panel that is already mounted", () => {
  const weasel = THEME_SOURCES.weasel as ThemeDefinition;
  const { result } = renderHook(() => useTrialTheme(DEFAULT_THEME, {}));
  expect(result.current.chain?.definition).toBe(weasel);
  const next: ThemeDefinition = { ...weasel };
  act(() => noteGenerated(DEFAULT_THEME, next));
  expect(result.current.chain?.definition).toBe(next);
});
