import { act } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { SurfaceContext } from '../surface/SurfaceContext';
import type { SurfaceHandle } from '../surface/useTiledSurface';
import { Workspace } from './Workspace';

function fakeHandle(): SurfaceHandle {
  return {
    invalidate: vi.fn(),
    invalidateAll: vi.fn(),
    invalidateRects: vi.fn(),
    invalidateBox: vi.fn(),
    registerTile: vi.fn(() => () => {}),
    registerClear: vi.fn(() => () => {}),
    registerPainter: vi.fn(() => () => {}),
    containerRef: vi.fn(),
    getContainer: vi.fn(() => null),
    subscribeContainer: vi.fn(() => () => {}),
    scope: vi.fn(),
    inScope: vi.fn(() => true),
    subscribeScope: vi.fn(() => () => {}),
  };
}

describe('Workspace with a surface above it', () => {
  it('invalidates rects when the tile set changes, because a re-tile moves tiles', async () => {
    const handle = fakeHandle();
    const { rerender } = await renderSettled(
      <SurfaceContext.Provider value={handle}>
        <Workspace ids={['a']} viewport={{ w: 800, h: 600 }}>
          <div>a</div>
        </Workspace>
      </SurfaceContext.Provider>,
      { wrapper: withIcons },
    );
    (handle.invalidateRects as ReturnType<typeof vi.fn>).mockClear();

    await act(async () => {
      rerender(
        <SurfaceContext.Provider value={handle}>
          <Workspace ids={['a', 'b']} viewport={{ w: 800, h: 600 }}>
            <div>a</div>
            <div>b</div>
          </Workspace>
        </SurfaceContext.Provider>,
      );
    });

    expect(handle.invalidateRects).toHaveBeenCalled();
  });
});
