import { afterEach, expect, it, vi } from 'vitest';
import { stubReducedMotion } from './stubMatchMedia';

afterEach(() => { vi.unstubAllGlobals(); });

it('uses the native media query event class in the browser', () => {
  const set = stubReducedMotion(false);
  const listener = vi.fn();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', listener);
  set(true);
  expect(listener.mock.calls.at(0)?.at(0)).toBeInstanceOf(MediaQueryListEvent);
});
