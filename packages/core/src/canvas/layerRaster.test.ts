import { describe, it, expect } from 'vitest';
import type { DrawCommand } from '@weasel-js/renderer';
import type { LayerDims, RenderLayer } from 'core/layers/render';
import { createViewportLayer } from 'domains/viewports/viewportLayer';
import { planLayerRaster } from './layerRaster';

const seen: LayerDims[] = [];
const probe: RenderLayer<unknown> = {
  id: 'probe', label: 'Probe', space: 'screen',
  draw: (_d, _v, dims) => { seen.push(dims); return [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 } } as DrawCommand]; },
};
const VIEW = { x: 10, y: 20, scale: { x: 2, y: 2 } };

describe('planLayerRaster', () => {
  it('sizes the raster pixelRatio times the CSS size, and the layers see that ratio as their dpr', () => {
    seen.length = 0;
    const plan = planLayerRaster({ layers: [probe], data: null, view: VIEW, size: { width: 120.4, height: 80 }, pixelRatio: 2 });
    expect([plan.width, plan.height]).toEqual([241, 160]);
    expect(seen.at(-1)).toMatchObject({ width: 120.4, height: 80, dpr: 2 });
    expect(plan.window).toEqual({ x: 0, y: 0, dims: { width: 120.4, height: 80, dpr: 2 } });
  });

  it('defaults to one output pixel per CSS pixel', () => {
    const plan = planLayerRaster({ layers: [probe], data: null, view: VIEW, size: { width: 50, height: 30 } });
    expect([plan.width, plan.height]).toEqual([50, 30]);
  });

  it('refuses a ratio that is not a positive number', () => {
    expect(() => planLayerRaster({ layers: [], data: null, view: VIEW, size: { width: 1, height: 1 }, pixelRatio: 0 })).toThrow(RangeError);
  });
});

describe('a viewport layer exported at its own density', () => {
  it('hands over its source, inner view, background, and the size of its bounds', () => {
    const inner = { x: 250, y: 200, scale: { x: 0.5, y: 0.5 } };
    const vp = createViewportLayer<{ n: number }, string>({
      id: 'pip', label: 'PiP', source: [probe as RenderLayer<string>], view: inner, background: '#fff',
      data: (outer) => `n=${outer.n}`,
      bounds: () => ({ x: 8, y: 8, width: 240, height: 160 }),
    });
    const stack = vp.content({ n: 3 }, VIEW, { width: 600, height: 400 });
    expect(stack).toMatchObject({ data: 'n=3', view: inner, size: { width: 240, height: 160 }, background: '#fff' });
    expect(stack.layers).toEqual([probe]);
    const plan = planLayerRaster({ ...stack, pixelRatio: 4 });
    expect([plan.width, plan.height]).toEqual([960, 640]);
  });
});

it('honors a source layer’s default visibility and explicit visibility', () => {
  const layers = [{ ...probe, defaultVisible: false }];
  const stack = { layers, data: null, view: VIEW, size: { width: 50, height: 30 } };
  expect(planLayerRaster(stack).commands).toHaveLength(0);
  const shown = { ...stack, layerVisibility: { probe: true } };
  expect(planLayerRaster(shown).commands).toHaveLength(1);
});
