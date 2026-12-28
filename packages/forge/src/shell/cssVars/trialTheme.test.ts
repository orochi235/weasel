import { act, renderHook } from '@testing-library/react';
import { THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import type { ThemeApi } from '@weasel-js/theme/engine';
import { afterEach, expect, it, vi } from 'vitest';
import macClassic from '../../../../theme/src/themes/mac-classic.theme.json';
import platinum from '../../../../theme/src/themes/platinum.theme.json';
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

/** A theme store listing `definitions`, none of which emits. */
const storeOf = (...definitions: object[]) => {
  const list = vi.fn<ThemeApi['list']>(async () =>
    definitions.map((definition) => ({ name: (definition as ThemeDefinition).name, hash: 'h1', emits: false, definition: definition as ThemeDefinition })),
  );
  return { list, get: vi.fn<ThemeApi['get']>(), put: vi.fn<ThemeApi['put']>() };
};

it('finds a theme the page was built without in the theme store, with everything it extends', async () => {
  const api = storeOf(macClassic, platinum);
  const { result } = renderHook(() => useTrialTheme('platinum', { density: 'roomy' }, api));
  expect(result.current.chain).toBeUndefined();
  await act(async () => {});
  expect(result.current.chain?.definition).toBe(platinum);
  expect(result.current.selection).toEqual({ mode: macClassic.axes.mode.default, density: 'roomy' });
});

it('has no definition for a theme the store does not list, and asks a store that failed again for the next theme', async () => {
  const api = storeOf(macClassic);
  api.list.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const { result, rerender } = renderHook(({ name }) => useTrialTheme(name, {}, api), { initialProps: { name: 'unfiled' } });
  await act(async () => {});
  expect(result.current.chain).toBeUndefined();
  rerender({ name: 'mac-classic' });
  await act(async () => {});
  expect(result.current.chain?.definition).toBe(macClassic);
  rerender({ name: 'unfiled' });
  await act(async () => {});
  expect(result.current.chain).toBeUndefined();
  expect(api.list).toHaveBeenCalledTimes(2);
});

it('asks no store about a theme the page was built with', async () => {
  const api = storeOf();
  renderHook(() => useTrialTheme(DEFAULT_THEME, {}, api));
  await act(async () => {});
  expect(api.list).not.toHaveBeenCalled();
});
