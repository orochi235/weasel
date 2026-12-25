import { describe, it, expect, vi } from 'vitest';
import { act } from '@testing-library/react';
import { type PolygonPath, pathFromD, pathToAnchors } from '@weasel-js/geom';
import { planeMap, toPlane, type ParallaxOptions, type View } from '@weasel-js/core';
import { setup } from './testing/penHarness';

// The real layer, recorded: the pen keeps its state to itself, and the one
// place it hands that object out is to the preview layer that paints from it.
vi.mock('./penPreviewLayer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./penPreviewLayer')>();
  return { ...actual, createPenPreviewLayer: vi.fn(actual.createPenPreviewLayer) };
});

const poly = (d: string) => pathFromD(d) as PolygonPath;
const pointsOf = (path: unknown) => pathToAnchors(path as PolygonPath).anchors.map((sub) => sub.map((a) => [a.x, a.y]));

const BACK: ParallaxOptions = { pan: 0.5, zoom: 0.5 };
/** The camera moves: a pan, or a pan and a zoom. */
const MOVES: Array<[string, Partial<View>]> = [
  ['a pan', { x: 40, y: -10 }],
  ['a pan and a zoom', { x: 40, y: -10, scale: { x: 2, y: 2 } }],
];
/** Where the camera-world point `p` lands in the world of a layer drawn with `parallax` under `camera`. */
const into = (camera: View, parallax: ParallaxOptions | undefined, p: { x: number; y: number }) =>
  (parallax ? toPlane(planeMap(camera, parallax), p) : p);
/** `p` as a path stores it, in single precision. */
const stored = (p: { x: number; y: number }) => [Math.fround(p.x), Math.fround(p.y)];

describe('usePenTool holds its draft in the plane it lands on', () => {
  describe.each([['a parallax layer', BACK], ['a plain layer', undefined]] as const)('on %s', (_name, parallax) => {
    const layers = [{ id: 'main', ...(parallax ? { parallax } : {}) }];

    it.each(MOVES)('a continued path takes a click placed after %s where it was placed', (_move, move) => {
      const p = setup({ paths: { n1: poly('M 0 0 L 100 0') }, layers });
      p.click(100, 0);
      Object.assign(p.camera, move);
      p.click(170, 30);
      p.enter();
      const at = into(p.camera, parallax, { x: 170, y: 30 });
      expect(pointsOf(p.scene.n1)).toEqual([[[0, 0], [100, 0], stored(at)]]);
    });

    it.each(MOVES)('a new drawing takes clicks either side of %s in the insert layer\'s world', (_move, move) => {
      const p = setup({ layers, insertLayer: 'main' });
      const first = into(p.camera, parallax, { x: 0, y: 0 });
      p.click(0, 0);
      Object.assign(p.camera, move);
      const second = into(p.camera, parallax, { x: 100, y: 20 });
      p.click(100, 20);
      p.enter();
      expect(pointsOf(p.adapter.added[0].path)).toEqual([[stored(first), stored(second)]]);
    });

    it.each(MOVES)('a handle drag follows the pointer through %s mid-drag', (_move, move) => {
      const p = setup({ layers, insertLayer: 'main' });
      p.click(0, 0);
      p.drag({ x: 100, y: 0 }, { x: 150, y: 50 }, {}, [], () => { Object.assign(p.camera, move); });
      expect(p.scratch.current!.anchors[1].outHandle).toEqual(into(p.camera, parallax, { x: 150, y: 50 }));
      expect(p.scratch.current!.anchors[1]).toMatchObject({ x: 100, y: 0 });
    });

    it.each(MOVES)('the close test after %s is read where the first anchor is drawn now', (_move, move) => {
      const p = setup({ layers, insertLayer: 'main', closeHitRadius: 8 });
      p.click(0, 0); p.click(100, 0); p.click(100, 100);
      Object.assign(p.camera, move);
      // The camera-world point the first anchor is drawn at now.
      const m = parallax ? planeMap(p.camera, parallax) : null;
      const drawn = m ? { x: (0 - m.offset.x) / m.scale.x, y: (0 - m.offset.y) / m.scale.y } : { x: 0, y: 0 };
      p.click(drawn.x + 1 / p.camera.scale.x, drawn.y);
      expect(p.adapter.added.map((a) => a.closed)).toEqual([true]);
      expect(pointsOf(p.adapter.added[0].path)).toEqual([[[0, 0], [100, 0], [100, 100]]]);
    });
  });

  it('a continuation that lets its node go carries the drawing into the insert layer\'s world', () => {
    const p = setup({
      paths: { n1: poly('M 0 0 L 100 0') },
      layers: [{ id: 'main', parallax: BACK }, { id: 'front' }],
      insertLayer: 'front',
    });
    p.click(100, 0);
    p.click(150, 0); p.click(200, 0);
    Object.assign(p.camera, { x: 40, y: 0 });
    // The node changed under the pen: its picked end moved, so the pen lets it go.
    act(() => { p.scene.n1 = poly('M 0 0 L 100 50'); });
    p.enter();
    const back = planeMap(p.camera, BACK);
    const out = (x: number, y: number) => [(x - back.offset.x) / back.scale.x, (y - back.offset.y) / back.scale.y];
    expect(pointsOf(p.adapter.added[0].path)).toEqual([[out(100, 0), out(150, 0), out(200, 0)]]);
  });
});
