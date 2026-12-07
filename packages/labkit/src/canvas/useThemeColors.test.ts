import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { type ThemeColorSpec, useThemeColors } from './useThemeColors';

it('drops a color the new spec no longer names, though the rest resolve the same', () => {
  const el = document.body.appendChild(document.createElement('div'));
  const both: ThemeColorSpec<string> = {
    fill: ['--lk-test-fill', 'red'],
    stroke: ['--lk-test-stroke', 'blue'],
  };
  const fillOnly: ThemeColorSpec<string> = { fill: ['--lk-test-fill', 'red'] };
  const { result, rerender } = renderHook(({ spec }) => useThemeColors(el, spec), {
    initialProps: { spec: both },
  });
  expect(Object.keys(result.current ?? {})).toEqual(['fill', 'stroke']);
  rerender({ spec: fillOnly });
  expect(Object.keys(result.current ?? {})).toEqual(['fill']);
  el.remove();
});
