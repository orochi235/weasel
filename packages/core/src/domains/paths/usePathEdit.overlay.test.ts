import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { polygonFromPoints } from '@weasel-js/geom';
import { usePathEditOverlayLayer, usePathEditState } from './usePathEdit';

const SQUARE = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]);
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function overlayDraw(inverts: boolean) {
  const extensions: never[] = [];
  const { result } = renderHook(() => {
    const state = usePathEditState({
      host: undefined, isAllowed: undefined, isSelectedNode: () => true, extensions, opening: { id: 'p' },
    });
    return usePathEditOverlayLayer(state, {
      nodeOf: () => ({ pose: { x: 0, y: 0, width: 10, height: 10 }, data: { path: SQUARE } }),
      planeOfNode: () => null,
      frameOf: () => ({ world: (p) => p, local: (p) => p, inverts }),
    });
  });
  return result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 });
}

describe('usePathEditOverlayLayer', () => {
  it('draws no anchors for a path whose parent frame is singular, which takes no edit', () => {
    expect(overlayDraw(true).length).toBeGreaterThan(0);
    expect(overlayDraw(false)).toEqual([]);
  });
});
