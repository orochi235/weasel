import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AnnotationStorage } from '../annotations/types';
import { useKeptMarks } from './useKeptMarks';

const storageHolding = (doc: string): AnnotationStorage => ({
  load: vi.fn(async () => doc as never),
  save: vi.fn(),
});

describe('useKeptMarks', () => {
  it("loads the marks again when the storage changes, rather than keeping the first storage's", async () => {
    const a = storageHolding('A');
    const b = storageHolding('B');
    const { result, rerender } = renderHook(({ storage }) => useKeptMarks(storage, 't'), {
      initialProps: { storage: a },
    });
    await waitFor(() => expect(result.current).toEqual({ ready: true, value: 'A' }));
    rerender({ storage: b });
    expect(result.current.ready).toBe(false);
    await waitFor(() => expect(result.current).toEqual({ ready: true, value: 'B' }));
    expect(b.load).toHaveBeenCalledOnce();
  });

  it('loads the marks again when the same storage comes back after none', async () => {
    let doc = 'before';
    const a: AnnotationStorage = { load: vi.fn(async () => doc as never), save: vi.fn() };
    const { result, rerender } = renderHook(
      ({ storage }: { storage: AnnotationStorage | undefined }) => useKeptMarks(storage, 't'),
      { initialProps: { storage: a as AnnotationStorage | undefined } },
    );
    await waitFor(() => expect(result.current).toEqual({ ready: true, value: 'before' }));
    doc = 'after';
    rerender({ storage: undefined });
    rerender({ storage: a });
    await waitFor(() => expect(result.current).toEqual({ ready: true, value: 'after' }));
  });

  it('opens with no marks when the load throws before returning its promise, as when it rejects', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken: AnnotationStorage = {
      load: () => {
        throw new Error('no storage');
      },
      save: vi.fn(),
    };
    const { result } = renderHook(() => useKeptMarks(broken, 't'));
    await waitFor(() => expect(result.current).toEqual({ ready: true, value: null }));
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
