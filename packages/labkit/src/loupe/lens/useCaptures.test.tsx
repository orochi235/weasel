import { act, renderHook } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { expect, it, vi } from 'vitest';
import { useCaptures } from './useCaptures';

it('invalidates a pending capture by the time the next request commits', async () => {
  vi.useFakeTimers();
  let pending: (() => boolean) | undefined;
  const results: boolean[] = [];
  const captures = {
    enabled: true,
    subscribe: () => () => {},
    capture: (live: () => boolean) => {
      pending = live;
      return new Promise<void>(() => {});
    },
    failed: vi.fn(),
  };
  try {
    const { rerender } = renderHook(
      (position) => {
        useCaptures(captures, [position]);
        useLayoutEffect(() => {
          if (pending) results.push(pending());
        });
      },
      { initialProps: 1 },
    );
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(pending?.()).toBe(true);
    rerender(2);
    expect(results).toEqual([false]);
  } finally {
    vi.useRealTimers();
  }
});
