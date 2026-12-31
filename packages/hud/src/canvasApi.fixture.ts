/** A canvas handle for hud's tests, with no canvas behind it. Test-only: nothing in the package imports it. */
import { vi } from 'vitest';
import { type CanvasExtensionApi, type RenderLayer } from '@weasel-js/core';
import { createPaintedCursorState } from '@weasel-js/cursor';

export interface StubCanvas extends CanvasExtensionApi {
  /** The layer registered last, while it is. */
  readonly _layer: RenderLayer<unknown> | undefined;
  /** Whether the canvas paints its layers, as `layerVisibility` says on a real one. True unless set. */
  shown: boolean;
}

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/** A handle on `element` whose surface is `width` by `height`, at the identity view, that hit-tests the layers it holds. */
export function stubCanvas(element: HTMLElement | null = null, width = 0, height = 0): StubCanvas {
  const layers: RenderLayer<unknown>[] = [];
  const api: StubCanvas = {
    get _layer() { return layers.at(-1); },
    shown: true,
    element, surface: null,
    getSurfaceRect: () => ({ x: 0, y: 0, width, height }),
    clientToWorld: (x, y) => [x, y],
    requestRedraw: vi.fn(),
    subscribeFrame: vi.fn(() => () => {}), subscribeBeforePaint: vi.fn(() => () => {}), subscribeResume: vi.fn(() => () => {}),
    registerLayer: vi.fn((layer: RenderLayer<unknown>) => {
      layers.push(layer);
      return () => { if (layers.includes(layer)) layers.splice(layers.indexOf(layer), 1); };
    }),
    isLayerPainted: (layer) => api.shown && layers.includes(layer),
    hitTestExtras: vi.fn((x: number, y: number) => {
      for (const layer of api.shown ? [...layers].reverse() : []) {
        const hit = layer.hitTest?.(x, y, undefined, VIEW, { width, height }, () => true);
        if (hit) return { layerId: layer.id, hit };
      }
      return null;
    }),
    getView: vi.fn(() => VIEW), setView: vi.fn(), subscribeView: vi.fn(() => () => {}),
    getPaintedVersion: vi.fn(() => 0),
    paintedCursor: createPaintedCursorState(),
    cursorSink: { setBase() {}, setOverride() {} },
    getDebug: () => null,
    canvasKey: {},
    pickAt: async () => 0,
    readIds: async () => ({ x: 0, y: 0, width: 0, height: 0, data: new Uint32Array(0) }), readIdsSync: () => null,
    worker: null,
  };
  return api;
}
