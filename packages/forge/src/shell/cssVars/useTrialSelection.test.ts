import { renderHook } from '@testing-library/react';
import { themeAxes, weaselTheme } from '@weasel-js/theme';
import { expect, it } from 'vitest';
import type { StoryGlobals } from '../../protocol/messages';
import { useTrialSelection } from './useTrialSelection';

const axes = themeAxes(weaselTheme);

it('keeps the selection while new globals hold the same values', () => {
  const { result, rerender } = renderHook(({ globals }: { globals: StoryGlobals }) => useTrialSelection(axes, globals), {
    initialProps: { globals: { mode: 'light' } },
  });
  const first = result.current;
  rerender({ globals: { mode: 'light' } });
  expect(result.current).toBe(first);
  rerender({ globals: { mode: 'dark' } });
  expect(result.current).not.toBe(first);
});

it('leaves out a mode the axis does not offer rather than taking it as the OS scheme', () => {
  const { result } = renderHook(() => useTrialSelection(axes, { mode: 'sepia' }));
  expect(Object.hasOwn(result.current, 'mode')).toBe(false);
});

it('follows the OS scheme for a mode preference', () => {
  const { result } = renderHook(() => useTrialSelection(axes, { mode: 'auto' }));
  expect(['light', 'dark']).toContain(result.current.mode);
});
