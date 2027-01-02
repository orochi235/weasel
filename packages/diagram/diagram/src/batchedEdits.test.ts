import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import { useBatchedEdits } from './batchedEdits';
import type { ContainerEdit } from './regionSync';

type Reports = ReturnType<typeof useBatchedEdits>;

const MOVE = { id: 'a', x: 1, y: 2 } as never;
const flush = () => new Promise<void>((resolve) => queueMicrotask(resolve));

describe('useBatchedEdits', () => {
  it('hands a batch to the onEdit current when it was reported, not one a re-render put in its place', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook(({ onEdit }) => useBatchedEdits(undefined, undefined, onEdit), { initialProps: { onEdit: first } });
    result.current.onMove!([MOVE], []);
    rerender({ onEdit: second });
    await flush();
    expect(first).toHaveBeenCalledWith({ moves: [MOVE], routes: [], containers: [] });
    expect(second).not.toHaveBeenCalled();
  });

  it('drops a batch still queued when the view unmounts', async () => {
    const onEdit = vi.fn();
    const { result, unmount } = renderHook(() => useBatchedEdits(undefined, undefined, onEdit));
    result.current.onMove!([MOVE], []);
    unmount();
    await flush();
    expect(onEdit).not.toHaveBeenCalled();
  });

  const EDIT: ContainerEdit = { kind: 'release', id: 'k' };
  const wrappers = [
    ['onMove', (r: Reports) => r.onMove!([MOVE], []), { moves: [MOVE], routes: [], containers: [] }],
    ['onEditContainer', (r: Reports) => r.onEditContainer!(EDIT), { moves: [], routes: [], containers: [EDIT] }],
  ] as const;

  it.each(wrappers)('hands an edit to the onEdit it was made under when %s itself swaps in another', async (_name, report, batch) => {
    const first = vi.fn();
    const second = vi.fn();
    const swap = () => view.rerender({ onEdit: second });
    const view = renderHook(({ onEdit }) => useBatchedEdits(swap, swap, onEdit), { initialProps: { onEdit: first } });
    report(view.result.current);
    await flush();
    expect(first).toHaveBeenCalledWith(batch);
    expect(second).not.toHaveBeenCalled();
  });

  it.each(wrappers)('hands over nothing when %s itself unmounts the view, then or from a later report', async (_name, report) => {
    const onEdit = vi.fn();
    const close = () => view.unmount();
    const view = renderHook(() => useBatchedEdits(close, close, onEdit));
    const reports = view.result.current;
    report(reports);
    report(reports);
    await flush();
    expect(onEdit).not.toHaveBeenCalled();
  });

  it('still batches under StrictMode, which cleans up and mounts again', async () => {
    const onEdit = vi.fn();
    const { result } = renderHook(() => useBatchedEdits(undefined, undefined, onEdit), { wrapper: StrictMode });
    result.current.onMove!([MOVE], []);
    await flush();
    expect(onEdit).toHaveBeenCalledTimes(1);
  });
});
