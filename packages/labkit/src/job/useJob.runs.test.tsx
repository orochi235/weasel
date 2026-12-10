import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { JobCapability, JobEvent } from './types';
import { useJob } from './useJob';

interface State {
  items: number[];
}

/** Yields `0..n-1`, each after the test opens the next gate. */
function gated(n: number): { run: () => AsyncGenerator<JobEvent<number>>; next: () => void } {
  const waiting: (() => void)[] = [];
  let opened = 0;
  return {
    async *run() {
      for (let i = 0; i < n; i++) {
        if (opened <= i) await new Promise<void>((r) => waiting.push(r));
        yield { kind: 'item', item: i };
      }
    },
    next: () => {
      opened += 1;
      waiting.shift()?.();
    },
  };
}

const drain = (): Promise<void> => act(() => new Promise<void>((r) => setTimeout(r, 0)));

describe('useJob runs', () => {
  it('folds a run’s items with the capability it started with, after the capability is replaced', async () => {
    const source = gated(2);
    const capability = (tag: number): JobCapability<State, unknown, number> => ({
      run: source.run,
      onItem: (item, state) => ({ items: [...state.items, item + tag] }),
    });
    let state: State = { items: [] };
    const setState = (next: State | ((prev: State) => State)): void => {
      state = typeof next === 'function' ? next(state) : next;
    };
    const { result, rerender } = renderHook(
      ({ cap }) => useJob({ capability: cap, config: null, state, setState }),
      { initialProps: { cap: capability(0) } },
    );
    act(() => result.current.start());
    source.next();
    await drain();
    rerender({ cap: capability(100) });
    source.next();
    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(state.items).toEqual([0, 1]);
  });
});
