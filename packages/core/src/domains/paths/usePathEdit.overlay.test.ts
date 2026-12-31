import { planeMap } from 'core/viewport/parallax';
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { boundsOfPath, polygonFromPoints, rectPath } from '@weasel-js/geom';
import { createPathEditingOverlayLayer } from './pathEditingOverlayLayer';
import type { PathEditExtension } from './pathEditExtension';
import { usePathEditOverlayLayer, usePathEditState } from './usePathEdit';

const SQUARE = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]);
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function overlayDraw(inverts: boolean, extensions: readonly PathEditExtension[] = []) {
  const { result } = renderHook(() => {
    const state = usePathEditState({
      host: undefined, isAllowed: undefined, isSelectedNode: () => true, extensions, opening: { id: 'p' },
    });
    return usePathEditOverlayLayer(state, {
      nodeOf: () => ({ pose: { x: 0, y: 0, width: 10, height: 10 }, data: { path: SQUARE } }),
      planeOfNode: () => null,
      frameOf: () => ({ world: (p) => p, local: (p) => p, inverts }),
      anchorHitPx: 14,
    });
  });
  return result.current.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 });
}

it('gives extension marks a rectangular drawn pose as a polygon', () => {
  const rect = rectPath(20, 30, 40, 50);
  const layer = createPathEditingOverlayLayer({
    getEditingId: () => 'p',
    getNode: () => ({ pose: SQUARE, data: null }),
    getPose: () => SQUARE,
    getDrawnPose: () => rect,
    getExtensions: () => [{
      id: 'probe',
      marks: ({ drawnPath }) => {
        expect(drawnPath.kind).toBe('polygon');
        expect(boundsOfPath(drawnPath)).toEqual(boundsOfPath(rect));
        return [];
      },
    }],
  });
  layer.draw(undefined, VIEW, { width: 100, height: 100, dpr: 1 });
});

it.each([1, 2, 4])('gives marks geometry in the path plane at camera zoom %s', (zoom) => {
  const { result } = renderHook(() => {
    const state = usePathEditState({
      host: undefined, isAllowed: undefined, isSelectedNode: () => true, opening: { id: 'p' },
      extensions: [{
        id: 'length',
        marks: ({ path, toScreen, scale }) => {
          expect(boundsOfPath(path).width).toBe(10);
          expect(scale).toEqual({ x: 1, y: 1 });
          expect(toScreen({ x: 10, y: 0 })).toEqual({ x: 10, y: 0 });
          return [];
        },
      }],
    });
    return usePathEditOverlayLayer(state, {
      nodeOf: () => ({ pose: SQUARE, data: { length: 10 } }),
      planeOfNode: (_id, view) => planeMap(view, { pan: 0, zoom: 0 }),
      anchorHitPx: 14,
    });
  });
  result.current.draw(undefined, { x: 20, y: 0, scale: { x: zoom, y: zoom } }, { width: 100, height: 100, dpr: 1 });
});

describe('usePathEditOverlayLayer', () => {
  it('draws no anchors for a path whose parent frame is singular, which takes no edit', () => {
    expect(overlayDraw(true).length).toBeGreaterThan(0);
    expect(overlayDraw(false)).toEqual([]);
  });

  it("gives extensions' marks the view's scale and the anchors' reach, as a press gives their parts", () => {
    const marks = vi.fn(() => []);
    overlayDraw(true, [{ id: 'probe', marks }]);
    expect(marks).toHaveBeenCalledWith(expect.objectContaining({ anchorHitPx: 14, scale: VIEW.scale }));
  });
});
