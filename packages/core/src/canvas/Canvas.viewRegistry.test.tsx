/**
 * `<Canvas>` as the surface of a view registry: what it attaches, and that it
 * takes it back.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { act, createRef } from 'react';
import { render } from '@testing-library/react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import type { RenderLayer } from 'core/layers/render';
import { createViewportLayer } from 'domains/viewports/viewportLayer';

import type { CanvasExtensionApi } from './canvasExtension';
import { ViewRegistryProvider, useOptionalViewRegistry, type SurfaceHandle, type ViewRegistration, type ViewRegistry } from './viewRegistry';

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
  claimsAbove: () => false, painted: (layers) => layers,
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
