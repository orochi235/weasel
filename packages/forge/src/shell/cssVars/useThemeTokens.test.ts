import { renderHook } from '@testing-library/react';
import { THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { afterEach, expect, it } from 'vitest';
import type { CssVarReport } from '../../protocol/messages';
import { chainOf, DEFAULT_THEME, forgetWritten, noteGenerated, type TrialTheme } from './trialTheme';
import { useThemeTokens } from './useThemeTokens';

afterEach(forgetWritten);

const weasel = THEME_SOURCES.weasel as ThemeDefinition;
const valueOf = (theme: TrialTheme, vars: readonly CssVarReport[], name: string) =>
  renderHook(() => useThemeTokens(theme, vars)).result.current.find((token) => token.name === name)?.value;

it('shows a trial under another theme the value its frame reports for a token no stylesheet references, and nothing of weasel’s before', () => {
  const unfiled: TrialTheme = { name: 'unfiled', chain: undefined, selection: {} };
  const reported = [{ name: '--wzl-radius-md', value: '0px', overridden: false, used: false, unreferenced: true }];
  expect(valueOf(unfiled, reported, '--wzl-radius-md')).toBe('0px');
  expect(valueOf(unfiled, [], '--wzl-radius-md')).toBe('');
});

it('falls back to the definition this page last wrote for a token the frame has not reported, until a report says otherwise', () => {
  const selection = { mode: 'dark', density: 'comfortable' };
  const saved: ThemeDefinition = { ...weasel, pins: { ...weasel.pins, 'radius-md': '9px' } };
  noteGenerated(DEFAULT_THEME, saved);
  const theme: TrialTheme = { name: DEFAULT_THEME, chain: chainOf(saved, () => undefined), selection };
  expect(valueOf(theme, [], '--wzl-radius-md')).toBe('9px');
  expect(valueOf(theme, [{ name: '--wzl-radius-md', value: '9px', overridden: false, used: false, unreferenced: true }], '--wzl-radius-md')).toBe('9px');
});
