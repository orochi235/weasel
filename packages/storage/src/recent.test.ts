import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRecent } from './recent';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('forgets a name at its deadline, though the page was suspended and no timer has run since', () => {
  const recent = createRecent(30_000);
  recent.add('a');
  vi.setSystemTime(Date.now() + 29_999);
  expect(recent.has('a')).toBe(true);
  vi.setSystemTime(Date.now() + 1);
  expect(recent.has('a')).toBe(false);
  expect(vi.getTimerCount()).toBe(1);
});
