import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useBatchedEdits } from './batchedEdits';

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
});
