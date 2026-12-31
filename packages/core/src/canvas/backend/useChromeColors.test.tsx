import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useChromeColors } from './useChromeColors';

it.each(['', 'unpaintable'])('uses each role’s fallback for a shared token with value %j', (value) => {
  const element = document.createElement('div');
  const token = '--chrome-probe';
  element.style.setProperty(token, value);
  const ref = { current: element };
  const { result } = renderHook(() => useChromeColors(ref, undefined, () => {}));
  expect(result.current.color({ token, fallback: '#f00' })).toBe('#f00');
  expect(result.current.color({ token, fallback: '#0f0' })).toBe('#0f0');
});
