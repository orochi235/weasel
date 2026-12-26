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

type Zone = Parameters<typeof usePreviewDropZone>[0];

const POINT = { x: 1, y: 1 };

/** A zone over `SCHEMA` with `view/grid` selected, and a way to change what it is given. */
function setUp(more: Partial<Zone> = {}) {
  vi.useFakeTimers();
  const onOpen = vi.fn();
  const restore = vi.fn();
  const given: Zone = { assetId: 'a', schema: () => SCHEMA, selected: () => ['view/grid'], onOpen, keeps: () => true, restore, ...more };
  const { result, rerender } = renderHook((props: Zone) => usePreviewDropZone(props), { initialProps: given });
  (result.current.stage as { current: HTMLDivElement | null }).current = document.createElement('div');
  const hold = (ms: number) => {
    act(() => { result.current.outside.over([leaf], [], POINT); });
    act(() => { vi.advanceTimersByTime(ms); });
  };
  return { result, onOpen, restore, hold, give: (next: Partial<Zone>) => { rerender({ ...given, ...next }); } };
}

describe('usePreviewDropZone', () => {
  it('puts back the selection a rail page\'s opening changed, when a drop keeps the selection', () => {
    const { result, onOpen, restore, hold } = setUp();
    hold(600);
    expect(onOpen).toHaveBeenCalledWith(['panels'], true);
    expect(result.current.outside.target([leaf], [], POINT)).not.toBeNull();
    expect(restore).toHaveBeenCalledWith(['view/grid']);
  });

  it.each([true, false])('puts it back when the drag ends with nothing landed, whether a drop keeps the selection (%s) or not', (keeps) => {
    const { result, restore, hold } = setUp({ keeps: () => keeps });
    hold(600);
    act(() => { result.current.outside.end(); });
    expect(restore.mock.calls).toEqual([[['view/grid']]]);
  });

  it('leaves the selection to a drop that landed, and what it was to the step it makes', async () => {
    const { result, restore, hold } = setUp({ keeps: () => false });
    hold(600);
    act(() => {
      result.current.outside.target([leaf], [], POINT);
      result.current.outside.end();
      expect(result.current.beforeOpening.current).toEqual(['view/grid']);
    });
    await act(async () => { await Promise.resolve(); });
    expect(result.current.beforeOpening.current).toBeNull();
    expect(restore).not.toHaveBeenCalled();
  });

  it.each<[string, Partial<Zone>]>([
    ['the preview locks', { locked: true }],
    ['another asset is shown', { assetId: 'b' }],
  ])('opens no page for a drag held still on its rail entry when %s first', (_, next) => {
    const { result, onOpen, hold, give } = setUp();
    hold(300);
    expect(result.current.drop).not.toBeNull();
    give(next);
    expect(result.current.drop).toBeNull();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('opens no page the schema has let go of', () => {
    let now = SCHEMA;
    const { onOpen, hold } = setUp({ schema: () => now });
    hold(300);
    now = { name: 'Prefs', children: { view: SCHEMA.children.view! } };
    act(() => { vi.advanceTimersByTime(1000); });
    expect(onOpen).not.toHaveBeenCalled();
  });
});
