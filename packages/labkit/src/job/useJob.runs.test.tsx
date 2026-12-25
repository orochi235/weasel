import { act, render, renderHook, waitFor } from '@testing-library/react';
import { useLayoutEffect } from 'react';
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
    const { result } = renderHook(() => useJob({ capability, config: null, state, setState }));
    act(() => result.current.start());
    source.next();
    await drain();
    expect(queued).toHaveLength(1);
    act(() => result.current.cancel());
    for (const update of queued) state = update(state);
    expect(state.items).toEqual([]);
  });

  it('drops an item the old run folds between the commit of a new epoch and its passive effects', async () => {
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
    let start = (): void => {};
    function Job({ epoch }: { epoch: number }) {
      start = useJob({ capability, config: null, state, setState, epoch }).start;
      return null;
    }
    // A later sibling's layout effect runs in the same commit as the job's, before any passive effect.
    function FoldInCommit({ epoch }: { epoch: number }) {
      useLayoutEffect(() => {
        if (epoch === 0) return;
        for (const update of queued.splice(0)) state = update(state);
      }, [epoch]);
      return null;
    }
    const view = (epoch: number) => (
      <>
        <Job epoch={epoch} />
        <FoldInCommit epoch={epoch} />
      </>
    );
    const { rerender } = render(view(0));
    act(() => start());
    source.next();
    await drain();
    expect(queued).toHaveLength(1);
    rerender(view(1));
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
