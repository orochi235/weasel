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

  it('drops an item a canceled run queued before the setter ran its update', async () => {
    const source = gated(1);
    const capability: JobCapability<State, unknown, number> = {
      run: source.run,
      onItem: (item, state) => ({ items: [...state.items, item] }),
    };
    let state: State = { items: [] };
    const queued: ((prev: State) => State)[] = [];
    const setState = (next: State | ((prev: State) => State)): void => {
      queued.push(typeof next === 'function' ? next : () => next);
    };
    const { result } = renderHook(() =>
      useJob({ capability, config: null, state, setState }),
    );
    act(() => result.current.start());
    source.next();
    await drain();
    expect(queued).toHaveLength(1);
    act(() => result.current.cancel());
    for (const update of queued) state = update(state);
    expect(state.items).toEqual([]);
  });

  it('fails a run whose begin the setter never runs, rather than leave it running', async () => {
    const capability: JobCapability<State, unknown, number> = {
      run: gated(1).run,
      onItem: (item, state) => ({ items: [...state.items, item] }),
      begin: () => ({ items: [] }),
    };
    const { result } = renderHook(() =>
      useJob({ capability, config: null, state: { items: [] }, setState: () => {} }),
    );
    act(() => result.current.start());
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toMatch(/begin never ran/);
  });
});
