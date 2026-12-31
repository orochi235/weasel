/**
 * `<Canvas>` as the surface of a view registry: what it attaches, and that it
 * takes it back.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { act, createRef } from 'react';
import { render } from '@testing-library/react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import { paintedLayers, type RenderLayer } from 'core/layers/render';
import { CanvasView } from '../subviews/CanvasView';
import { DEBUG_OVERLAY_ID } from '../../debug/createDebugOverlayLayer';
import { createViewportLayer } from 'domains/viewports/viewportLayer';

import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { ViewRegistryProvider, useOptionalViewRegistry, type SurfaceHandle, type ViewRegistration, type ViewRegistry } from '../subviews/viewRegistry';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn(() => null);
});

function Probe({ onRegistry }: { onRegistry: (r: ViewRegistry) => void }) {
  onRegistry(useOptionalViewRegistry()!);
  return null;
}

const handle = (): SurfaceHandle => ({
  view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
  dims: () => ({ width: 1, height: 1 }),
  layers: () => [],
  requestRedraw: () => {},
  pressIn: () => null, pressAt: () => null,
  claimsAbove: () => false, painted: () => [],
  clientToWorld: (x, y) => [x, y],
  chromeState: () => ({
    selection: [], multiActive: false, boundsOf: () => null, unionBounds: null,
    modifiers: { alt: false, shift: false, meta: false, ctrl: false },
  }),
});

describe('<Canvas> surface attachment', () => {
  it('detaches its handle from the registry when it unmounts', () => {
    let registry!: ViewRegistry;
    const ui = (mounted: boolean) => (
      <ViewRegistryProvider>
        <Probe onRegistry={(r) => { registry = r; }} />
        {mounted && <Canvas width={100} height={100} layers={{}} />}
      </ViewRegistryProvider>
    );
    const { rerender } = render(ui(true));
    expect(registry.surface()).not.toBeNull();
    rerender(ui(false));
    expect(registry.surface()).toBeNull();
  });

  it('leaves a handle another surface attached since', () => {
    let registry!: ViewRegistry;
    render(
      <ViewRegistryProvider>
        <Probe onRegistry={(r) => { registry = r; }} />
      </ViewRegistryProvider>,
    );
    const second = handle();
    const detachFirst = registry.attachSurface(handle());
    registry.attachSurface(second);
    detachFirst();
    expect(registry.surface()).toBe(second);
  });
});

function claiming(id: string): RenderLayer<unknown> {
  return { id, label: id, space: 'screen', draw: () => [], hitTest: () => ({}) };
}

describe('<Canvas> claimsAbove', () => {
  it('answers for registered layers only: the slot stack paints under the views', () => {
    let registry!: ViewRegistry;
    const ref = createRef<CanvasExtensionApi>();
    render(
      <ViewRegistryProvider>
        <Probe onRegistry={(r) => { registry = r; }} />
        <Canvas ref={ref} width={100} height={100} layers={{ handles: { layer: claiming('slot'), after: 'scene' } }} />
      </ViewRegistryProvider>,
    );
    expect(registry.surface()!.claimsAbove(10, 10)).toBe(false);
    act(() => { ref.current!.registerLayer(claiming('hud')); });
    expect(registry.surface()!.claimsAbove(10, 10)).toBe(true);
  });
});

it('resolves root input and view lookup against the same stack that paint orders', () => {
  let registry!: ViewRegistry;
  const ref = createRef<CanvasExtensionApi>();
  const overlay = claiming(DEBUG_OVERLAY_ID);
  const slot = claiming('view');
  const replacement = { ...claiming('view'), hitTest: undefined };
  const order = ['view', DEBUG_OVERLAY_ID];
  const bounds = { x: 0, y: 0, width: 100, height: 100 };
  render(
    <ViewRegistryProvider>
      <Probe onRegistry={(r) => { registry = r; }} />
      <Canvas ref={ref} width={100} height={100} layers={{ probe: { layer: slot } }} layerOrder={order} debug={{ fps: true }} />
      <CanvasView id="view" bounds={bounds} defaultView={handle().view()} />
      <CanvasView id="host" bounds={bounds} defaultView={handle().view()} paint={false} />
    </ViewRegistryProvider>,
  );
  const surface = registry.surface()!;
  const viewport = registry.get('view')!.layer;
  const debug = surface.painted().find((layer) => layer.id === DEBUG_OVERLAY_ID)!;
  expect(debug).toBeDefined();
  expect(ref.current!.hitTestExtras(10, 10)).toBeNull();
  act(() => {
    ref.current!.registerLayer(overlay);
    ref.current!.registerLayer(replacement);
    expect(surface.painted()).toEqual(paintedLayers([slot, viewport, overlay, replacement, debug], {}, order));
    expect(ref.current!.isLayerPainted(overlay)).toBe(false);
    expect(ref.current!.hitTestExtras(10, 10)).toBeNull();
    expect(surface.claimsAbove(10, 10)).toBe(false);
    expect(registry.viewAt({ x: 10, y: 10 }, { except: 'host' }).id).toBeNull();
  });
});

it('keeps a rebuilt child in place among its equally ordered siblings', () => {
  let registry!: ViewRegistry;
  const bounds = { x: 0, y: 0, width: 100, height: 100 };
  const view = handle().view();
  const ui = (label: string) => (
    <ViewRegistryProvider>
      <Probe onRegistry={(r) => { registry = r; }} />
      <Canvas width={100} height={100} layers={{}} />
      <CanvasView id="parent" bounds={bounds} defaultView={view} />
      <CanvasView id="a" parent="parent" bounds={bounds} defaultView={view} label={label} />
      <CanvasView id="b" parent="parent" bounds={bounds} defaultView={view} />
      <CanvasView id="c" parent="parent" bounds={bounds} defaultView={view} />
    </ViewRegistryProvider>
  );
  const { rerender } = render(ui('original'));
  const first = registry.get('a');
  rerender(ui('updated'));
  expect(registry.get('a')).not.toBe(first);
  expect(registry.list().map(({ id }) => id)).toEqual(['parent', 'a', 'b', 'c']);
  expect(registry.surface()!.painted().filter(({ id }) => registry.get(id)).map(({ id }) => id))
    .toEqual(['parent', 'a', 'b', 'c']);
  expect(registry.viewAt({ x: 10, y: 10 }).id).toBe('c');
});

describe('view registration', () => {
  it('skips a second view with an id already registered, with an error', () => {
    let registry!: ViewRegistry;
    render(
      <ViewRegistryProvider>
        <Probe onRegistry={(r) => { registry = r; }} />
      </ViewRegistryProvider>,
    );
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const first = { id: 'detail', order: 0 } as unknown as ViewRegistration;
      const second = { id: 'detail', order: 0 } as unknown as ViewRegistration;
      const release = registry.register(first, {});
      registry.register(second, {});
      expect(registry.list()).toEqual([first]);
      expect(error).toHaveBeenCalledTimes(1);
      expect(String(error.mock.calls[0]![0])).toContain('"detail"');
      release();
      expect(registry.list()).toEqual([second]);
    } finally {
      error.mockRestore();
    }
  });

  it('registers a skipped view once the view holding its id goes away, and not after it went itself', () => {
    let registry!: ViewRegistry;
    render(
      <ViewRegistryProvider>
        <Probe onRegistry={(r) => { registry = r; }} />
      </ViewRegistryProvider>,
    );
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const view = () => ({ id: 'detail', order: 0 }) as unknown as ViewRegistration;
      const [first, second, third] = [view(), view(), view()];
      const releaseFirst = registry.register(first, {});
      const releaseSecond = registry.register(second, {});
      registry.register(third, {});
      releaseSecond();
      releaseFirst();
      expect(registry.list()).toEqual([third]);
    } finally {
      error.mockRestore();
    }
  });

  it('keeps a view its id when it releases one registration and registers the next in the same commit', () => {
    let registry!: ViewRegistry;
    render(
      <ViewRegistryProvider>
        <Probe onRegistry={(r) => { registry = r; }} />
      </ViewRegistryProvider>,
    );
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const view = () => ({ id: 'detail', order: 0 }) as unknown as ViewRegistration;
      const [held, duplicate, rebuilt] = [view(), view(), view()];
      const owner = {};
      const releaseHeld = registry.register(held, owner);
      registry.register(duplicate, {});
      releaseHeld();
      registry.register(rebuilt, owner);
      expect(registry.list()).toEqual([rebuilt]);
      expect(error).toHaveBeenCalledTimes(1);
    } finally {
      error.mockRestore();
    }
  });
});

it('finds the source view without resolving cameras that follow the lookup', () => {
  let registry!: ViewRegistry;
  render(
    <ViewRegistryProvider>
      <Probe onRegistry={(r) => { registry = r; }} />
    </ViewRegistryProvider>,
  );
  const camera = handle().view();
  const resolveOutside = vi.fn(() => camera);
  const add = (id: string, x: number, view: () => typeof camera, followsView = false) => {
    const layer = createViewportLayer({
      id, label: id, source: [], view, bounds: () => ({ x, y: 0, width: 20, height: 20 }),
    });
    registry.register({ id, order: 0, layer, followsView: () => followsView } as ViewRegistration, {});
  };
  add('source', 0, () => camera);
  add('outside', 50, resolveOutside);
  add('first-lens', 0, () => registry.viewAt({ x: 5, y: 5 }, { except: 'first-lens' }).view, true);
  add('second-lens', 30, () => registry.viewAt({ x: 5, y: 5 }, { except: 'second-lens' }).view, true);

  expect(registry.viewAt({ x: 5, y: 5 }, { except: 'first-lens' }).id).toBe('source');
  expect(resolveOutside).not.toHaveBeenCalled();
});
