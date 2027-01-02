import { expect, it, vi } from 'vitest';
import { watchRoots } from './elementRoots';
import { recheckSlowly } from './slowRecheck';

it.each(['timer', 'root'] as const)('runs the remaining placement checks after a %s check throws', async (source) => {
  const root = document.createElement('div').attachShadow({ mode: 'open' });
  const watch = source === 'timer'
    ? (check: () => void) => recheckSlowly(document, check)
    : (check: () => void) => watchRoots([root], check);
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
  const seen = vi.fn();
  if (source === 'timer') vi.useFakeTimers();
  const stopFirst = watch(() => { throw new Error('placement failed'); });
  const stopSecond = watch(seen);
  try {
    if (source === 'timer') vi.advanceTimersByTime(1000);
    else {
      root.append(document.createElement('div'));
      await Promise.resolve();
    }
    expect(logged).toHaveBeenCalledOnce();
    expect(seen).toHaveBeenCalledOnce();
  } finally {
    stopFirst();
    stopSecond();
    logged.mockRestore();
    vi.useRealTimers();
  }
});
