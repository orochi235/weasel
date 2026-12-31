import { describe, expect, it, vi } from 'vitest';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import type { RenderLayer } from 'core/layers/render';
import { createPreviewPaths, PREVIEW_PATHS_LAYER_ID } from './previewPaths';

const square = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } as const;

function fakeCanvas() {
  const layers: RenderLayer<unknown>[] = [];
  const api = {
    registerLayer: vi.fn((layer: RenderLayer<unknown>) => {
      layers.push(layer);
      return () => { layers.splice(layers.indexOf(layer), 1); };
    }),
    requestRedraw: vi.fn(),
  } as unknown as CanvasExtensionApi;
  const drawn = () => layers.flatMap((l) => l.draw(undefined, {} as never, {} as never) as unknown[]);
  return { api, layers, drawn };
}

describe('createPreviewPaths', () => {
  it('draws the paths on a layer attached while they are shown', () => {
    const c = fakeCanvas();
    const dep = createPreviewPaths(() => c.api);
    const hide = dep.show([{ path: square }]);
    expect(c.layers.map((l) => l.id)).toEqual([PREVIEW_PATHS_LAYER_ID]);
    expect(c.drawn()).toHaveLength(1);
    hide();
    expect(c.layers).toEqual([]);
  });

  it('lets a later show replace an earlier one, which then takes nothing down', () => {
    const c = fakeCanvas();
    const dep = createPreviewPaths(() => c.api);
    const first = dep.show([{ path: square }]);
    const second = dep.show([{ path: square }, { path: square }]);
    first();
    expect(c.drawn()).toHaveLength(2);
    expect(c.api.registerLayer).toHaveBeenCalledTimes(1);
    second();
    expect(c.layers).toEqual([]);
  });

  it('moves to a new canvas when the one it answers changes between shows', () => {
    const a = fakeCanvas();
    const b = fakeCanvas();
    let current = a.api;
    const dep = createPreviewPaths(() => current);
    dep.show([{ path: square }]);
    current = b.api;
    const hide = dep.show([{ path: square }]);
    expect(a.layers).toEqual([]);
    expect(b.drawn()).toHaveLength(1);
    hide();
    expect(b.layers).toEqual([]);
  });

  it('replaces a preview even when the canvas becomes unavailable', () => {
    const c = fakeCanvas();
    let current: CanvasExtensionApi | null = c.api;
    const dep = createPreviewPaths(() => current);
    const first = dep.show([{ path: square }]);
    current = null;
    const second = dep.show([{ path: square }]);
    expect(c.layers).toEqual([]);
    current = c.api;
    const third = dep.show([{ path: square }]);
    second();
    first();
    expect(c.drawn()).toHaveLength(1);
    third();
    expect(c.layers).toEqual([]);
  });

  it('shows nothing before the canvas mounts', () => {
    const dep = createPreviewPaths(() => null);
    expect(() => dep.show([{ path: square }])()).not.toThrow();
  });
});
