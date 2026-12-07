import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { usePreviewDropZone } from './usePreviewDropZone';

// jsdom lays nothing out, so the form cannot say what is under a point: the mark is given.
vi.mock('@weasel-js/ui', async (original) => ({
  ...(await original<typeof import('@weasel-js/ui')>()),
  prefDropTargetAt: () => ({ path: 'panels', where: 'into', rail: true }),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const leaf = { kind: 'boolean', name: 'Dock', description: '', default: true } as const;
const SCHEMA: PrefGroup = {
  name: 'Prefs',
  children: { view: { name: 'View', children: { grid: leaf } }, panels: { name: 'Panels', children: { dock: leaf } } },
};

describe('usePreviewDropZone', () => {
  it('puts back the selection a rail page\'s opening changed, when a drop keeps the selection', () => {
    vi.useFakeTimers();
    const onOpen = vi.fn();
    const restore = vi.fn();
    const { result } = renderHook(() => usePreviewDropZone({
      schema: () => SCHEMA, selected: () => ['view/grid'], onOpen, keeps: () => true, restore,
    }));
    (result.current.stage as { current: HTMLDivElement | null }).current = document.createElement('div');
    const point = { x: 1, y: 1 };
    act(() => { result.current.outside.over([leaf], [], point); });
    act(() => { vi.advanceTimersByTime(600); });
    expect(onOpen).toHaveBeenCalledWith(['panels']);
    expect(result.current.outside.target([leaf], [], point)).not.toBeNull();
    expect(restore).toHaveBeenCalledWith(['view/grid']);
  });
});
