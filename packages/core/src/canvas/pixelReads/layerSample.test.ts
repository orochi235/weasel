import { describe, it, expect, vi } from 'vitest';
import { mat3, type GlMat3 } from '@weasel-js/geom';
import type { RasterWindow } from '../headless/renderSceneToPixelsTypes';
import type { DrawCommand } from '@weasel-js/renderer';
import type { RenderLayer } from 'core/layers/render';
import { createScene } from 'core/scene/scene';
import { createLayerSampler, planLayerSample } from './layerSample';

const raster = vi.hoisted(() => ({ calls: [] as { view?: GlMat3; window?: RasterWindow }[] }));
vi.mock('../headless/renderSceneToPixels', () => ({
  createRasterSession: () => ({
    renderCommands: (_c: unknown, size: { width: number; height: number }, options: { view?: GlMat3; window?: RasterWindow }) => {
      raster.calls.push(options);
      return { width: size.width, height: size.height, data: new Uint8ClampedArray(size.width * size.height * 4) };
    },
    dispose: () => undefined,
  }),
}));
import { documentLayersOf } from '../SceneCanvas/useSceneColorAt';

const rect = (x: number, y: number, w: number, h: number): DrawCommand => ({
  kind: 'path',
  path: { kind: 'rect', x, y, width: w, height: h },
  fill: { paint: { kind: 'solid', color: '#ff0000' } },
});

const screenLayer = (cmds: DrawCommand[]): RenderLayer<unknown> => ({
  id: 'doc', label: 'Doc', space: 'screen', draw: () => cmds,
});

const at = (x: number, y: number) => ({
  view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
  dims: { width: 100, height: 100, dpr: 2 },
  point: { x, y },
});

describe('planLayerSample', () => {
  it('places the device pixel under the point in the middle of a 3 × 3 raster', () => {
    const plan = planLayerSample({ layers: [screenLayer([rect(0, 0, 100, 100)])], ...at(10.3, 20.8) })!;
    expect([plan.width, plan.height]).toEqual([3, 3]);
    expect(plan.center).toEqual({ x: 1, y: 1 });
    // CSS (10.3, 20.8) at dpr 2 is device (20, 41); the raster starts one pixel up and left.
    expect(plan.window).toEqual({ x: 19, y: 40, dims: { width: 100, height: 100, dpr: 2 } });
  });

  it('draws only what reaches the region', () => {
    const near = rect(9, 19, 4, 4);
    const far = rect(80, 80, 4, 4);
    const plan = planLayerSample({ layers: [screenLayer([near, far])], ...at(10, 20) })!;
    expect(plan.commands.flatMap((c) => (c.kind === 'group' ? c.children : [c]))).toEqual([near]);
  });

  it('composites sampled group members without drawing the rest of the group', () => {
    const plan = planLayerSample({
      layers: [{ ...screenLayer([rect(9, 19, 4, 4)]), id: 'scene:marks' }],
      layerGroups: [{ id: 'opacity', alpha: 0.5, layers: ['scene', 'chrome'] }],
      ...at(10, 20),
    });
    expect(plan?.commands).toEqual([expect.objectContaining({ kind: 'group', alpha: 0.5 })]);
  });

  it('uses the rounded backing-store density along each axis', () => {
    const plan = planLayerSample({
      layers: [screenLayer([])],
      ...at(80.1, 4.75),
      dims: { width: 101, height: 10, dpr: 1.25 },
    })!;
    expect(plan.window.x + plan.center.x).toBe(99);
    expect(plan.window.y + plan.center.y).toBe(6);
  });

  it('samples the last backing column for a point in the last CSS pixel when the backing size rounds down', () => {
    const plan = planLayerSample({
      layers: [screenLayer([])],
      view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
      dims: { width: 101, height: 10, dpr: 1.25 },
      point: { x: 100.9, y: 5 },
    })!;
    // The backing store is round(101 × 1.25) = 126 columns, so the last one is 125.
    expect(plan.window.x + plan.center.x).toBe(125);
  });

  it('is null off the canvas', () => {
    const layers = [screenLayer([])];
    expect(planLayerSample({ layers, ...at(-1, 5) })).toBeNull();
    expect(planLayerSample({ layers, ...at(100, 5) })).toBeNull();
  });
});

describe('createLayerSampler', () => {
  it("hands the renderer the canvas's frame and view, so 'world'-unit paint lands where the canvas puts it", () => {
    const sampler = createLayerSampler();
    // View: world (5, 6) at the canvas's corner, two CSS px per world unit; dpr 2.
    sampler.rgba({ layers: [screenLayer([])], view: { x: 5, y: 6, scale: { x: 2, y: 2 } }, dims: at(10, 20).dims, point: { x: 10, y: 20 } });
    const { view, window } = raster.calls[0]!;
    expect(view && mat3.transformPoint(view, 10, 15)).toEqual([10, 18]);
    expect(window).toEqual({ x: 19, y: 39, dims: { width: 100, height: 100, dpr: 2 } });
    sampler.dispose();
  });
});

describe('documentLayersOf', () => {
  it('keeps the scene layers the canvas shows, leaving out hidden and annotation layers', () => {
    const scene = createScene({ systemLayers: [{ id: 'art' }, { id: 'notes', annotation: true }, { id: 'off' }] });
    const layer = (key: string): { key: string; layer: RenderLayer<unknown> } =>
      ({ key, layer: { id: key, label: key, draw: () => [] } });
    const slot = { layers: [layer('scene:art'), layer('scene:notes'), layer('scene:off')] };
    expect(documentLayersOf(slot, scene, { 'scene:off': false }).map((l) => l.id)).toEqual(['scene:art']);
    expect(documentLayersOf(null, scene, undefined)).toEqual([]);
  });

  it('keeps only the layers layerOrder names, in its order', () => {
    const scene = createScene({ systemLayers: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] });
    const layer = (key: string): { key: string; layer: RenderLayer<unknown> } =>
      ({ key, layer: { id: key, label: key, draw: () => [] } });
    const slot = { layers: [layer('scene:a'), layer('scene:b'), layer('scene:c')] };
    expect(documentLayersOf(slot, scene, undefined, ['grid', 'scene:c', 'scene:a']).map((l) => l.id)).toEqual(['scene:c', 'scene:a']);
  });
});
