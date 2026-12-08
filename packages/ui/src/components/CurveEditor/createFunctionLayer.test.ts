import { describe, expect, it, vi } from 'vitest';
import { createFunctionLayer, functionLayerState } from './createFunctionLayer';
import { NO_MODIFIERS } from './layerCtx';
import type { LayerCtx } from './layerTypes';

// A 100 px square plot over the unit square, y running up.
const ctx: LayerCtx = {
  modelRange: { xMin: 0, xMax: 1, yMin: 0, yMax: 1 },
  plotSize: { width: 100, height: 100 },
  toPlot: (p) => ({ x: p.x * 100, y: 100 - p.y * 100 }),
  toModel: (p) => ({ x: p.x / 100, y: (100 - p.y) / 100 }),
  modifiers: NO_MODIFIERS,
};
const press = { button: 0, pointerType: 'mouse' } as PointerEvent;
const line = functionLayerState([{ x: 0, y: 0.5 }, { x: 1, y: 0.5 }]);

describe('a function layer at its point limit', () => {
  const layer = createFunctionLayer({ constrain: 'function', maxPoints: 2 });

  it('claims no press on its curve away from its anchors, leaving it to the layers below', () => {
    expect(layer.hitTest!(line, { x: 50, y: 50 }, ctx)).toBeNull();
  });

  it('still grabs the anchor a press on its curve would crowd', () => {
    const commit = vi.fn();
    const gesture = layer.onPointerDown!(line, { kind: 'curve', payload: { segIdx: 0 } }, press, ctx, {
      plot: { x: 0.05, y: 50 }, model: { x: 0.0005, y: 0.5 }, commit,
    });
    expect(gesture).toBeDefined();
    expect(commit.mock.calls[0][0]).toEqual({ ...line, activeIndex: 0 });
  });
});

describe('an empty click-curve layer with its curve hidden', () => {
  it('adds its first anchor by a click anywhere in the plot', () => {
    const commit = vi.fn();
    const layer = createFunctionLayer({ addPointMode: 'click-curve', curve: false });
    layer.onEmptyPointerDown!(functionLayerState([]), { x: 0.5, y: 0.5 }, press, ctx, { plot: { x: 50, y: 50 }, model: { x: 0.5, y: 0.5 }, commit });
    expect(commit.mock.calls[0][0].points).toEqual([{ x: 0.5, y: 0.5 }]);
  });
});
