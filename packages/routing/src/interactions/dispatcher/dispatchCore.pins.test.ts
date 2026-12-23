import { describe, expect, it, vi } from 'vitest';
import { createDispatchCore, type DispatchCoreSources } from './dispatchCore';
import type { ViewIdResolver } from './gestureDispatcherOptions';

/** A resolver that pins a pressed pointer to `pinTo` and routes everything else to `elsewhere`. */
function resolver(pinTo: string, elsewhere: string) {
  const pins = new Map<number, string>();
  const r: ViewIdResolver = {
    begin: vi.fn((pointerId: number) => { pins.set(pointerId, pinTo); return { id: pinTo }; }),
    at: vi.fn((pointerId: number | null) => ({ id: (pointerId !== null ? pins.get(pointerId) : undefined) ?? elsewhere })),
    end: vi.fn((pointerId: number) => { pins.delete(pointerId); }),
  };
  return r;
}

describe('a pointer pinned to a view', () => {
  it('stays routed to it, and is unpinned by the resolver that pinned it, after the host replaces its resolver', () => {
    const first = resolver('A', 'A');
    const second = resolver('B', 'B');
    let current = first;
    const targets = [{ id: 'A' }, { id: 'B' }];
    const core = createDispatchCore({
      canvas: null,
      views: () => ({ targets: () => targets, resolver: current }),
    } as unknown as DispatchCoreSources);
    core.routeDown(1, 0, 0);
    current = second;
    core.routeAt(1, 100, 0);
    expect(core.routedView()).toBe('A');
    core.routeRelease(1);
    expect(first.end).toHaveBeenCalledWith(1);
    expect(second.end).not.toHaveBeenCalled();
    core.routeAt(1, 100, 0);
    expect(core.routedView()).toBe('B');
  });

  it('stays with the root it went down in, and out of the resolver, when the host adds views before its release', () => {
    const added = resolver('A', 'A');
    let views: { targets: () => { id: string }[]; resolver: ViewIdResolver } | undefined;
    const core = createDispatchCore({ canvas: null, views: () => views } as unknown as DispatchCoreSources);
    core.routeDown(1, 0, 0);
    views = { targets: () => [{ id: 'A' }], resolver: added };
    core.routeAt(1, 100, 0);
    expect(core.routedView()).toBeNull();
    core.routeRelease(1);
    expect(added.end).not.toHaveBeenCalled();
    core.routeAt(1, 100, 0);
    expect(core.routedView()).toBe('A');
  });
});

describe('a context taken for one view', () => {
  it("keeps that view's deps and rules after the routing moves to another view", () => {
    const canvas = document.createElement('canvas');
    const base = { register: vi.fn(), get: vi.fn(() => 'canvas') };
    const view = (id: string) => ({ id, deps: () => ({ camera: `${id}-camera` }), getRuleCtx: () => ({ view: id }) });
    const targets = [view('A'), view('B')];
    const core = createDispatchCore({
      canvas,
      root: () => ({ id: null }),
      views: () => ({ targets: () => targets, resolver: resolver('A', 'A') }),
      context: () => ({ depRegistry: base }),
      clientToLocal: () => undefined,
    } as unknown as DispatchCoreSources);
    core.setRoutedView('A');
    const ctx = core.ctxNow();
    core.setRoutedView('B');
    expect(ctx.viewId).toBe('A');
    expect(ctx.depRegistry.get('inputSurface')).toBe(canvas);
    expect(ctx.depRegistry.get('camera' as never)).toBe('A-camera');
    expect(ctx.getRuleCtx?.()).toEqual({ view: 'A' });
    expect(core.ctxNow().depRegistry.get('camera' as never)).toBe('B-camera');
  });
});
