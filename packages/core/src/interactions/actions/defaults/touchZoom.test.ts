import { describe, it, expect } from 'vitest';
import { stubDeps } from '../testUtils';
import { touchZoomAction } from './touchZoom';
import type { InvocationCtx } from '@weasel-js/routing';
import type { ViewApi } from '../depTypes/depSchema';
import type { View } from 'core/viewport/view';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeViewApi(initial: View): ViewApi & { current: View } {
  const api = {
    current: { ...initial },
    get() { return api.current; },
    set(v: View) { api.current = { ...v }; },
  };
  return api;
}

function makeCtx(viewApi?: ViewApi, spreadOverride?: number): InvocationCtx {
  return {
    world: { x: 0, y: 0 },
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: stubDeps(viewApi ? { view: viewApi } : { view: { x: 0, y: 0, scale: 1 } }),
    multiTouch: {
      centroid: { x: 100, y: 100 },
      spread: spreadOverride ?? 100,
      rotation: 0,
    },
  };
}

function makeMoveCtx(centroid: { x: number; y: number }, currentSpread: number, startSpread: number): InvocationCtx {
  return {
    world: { x: 0, y: 0 },
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: {},
    multiTouch: {
      centroid,
      spread: currentSpread,
      rotation: 0,
      pinch: { startSpread, currentSpread, centroid },
    },
  };
}

function getOngoingInvoker(action: typeof touchZoomAction) {
  if (!action.invoker || action.invoker.timing !== 'ongoing') {
    throw new Error('Expected ongoing invoker');
  }
  return action.invoker;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('touchZoomAction descriptor', () => {
  it('declares id, label, multiTouch defaultBinding, and ongoing timing', () => {
    expect(touchZoomAction.id).toBe('viewport.touchZoom');
    expect(touchZoomAction.label).toBe('Touch Zoom');
    expect(touchZoomAction.defaultBinding).toEqual([{ spec: { kind: 'multiTouch', fingers: 2 }, opts: { id: 'viewport.touchZoom.multiTouch' } }]);
    expect(touchZoomAction.invoker?.timing).toBe('ongoing');
  });

  it('requires view dep', () => {
    expect(touchZoomAction.requires).toContain('view');
  });

  it('enabled returns true (always enabled)', () => {
    expect(touchZoomAction.enabled!()).toBe(true);
  });

  it('start returns empty handle when view dep is absent', () => {
    const invoker = getOngoingInvoker(touchZoomAction);
    const emptyCtx: InvocationCtx = {
      world: { x: 0, y: 0 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {},
    };
    const handle = invoker.start(emptyCtx, undefined);
    expect(handle).toEqual({});
  });

  it('start returns empty handle when multiTouch is absent', () => {
    const invoker = getOngoingInvoker(touchZoomAction);
    const ctxNoMT: InvocationCtx = {
      world: { x: 0, y: 0 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: stubDeps({ view: { x: 0, y: 0, scale: 1 } }),
    };
    const handle = invoker.start(ctxNoMT, undefined);
    expect(handle).toEqual({});
  });

  it('onMove zooms in when spread increases (factor > 1)', () => {
    const invoker = getOngoingInvoker(touchZoomAction);
    const viewApi = makeViewApi({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    // Start: spread 100
    const handle = invoker.start(makeCtx(viewApi, 100), undefined);

    // Move: spread grows to 200 → factor = 200/100 = 2
    handle.onMove!(makeMoveCtx({ x: 100, y: 100 }, 200, 100));

    expect(viewApi.current.scale.x).toBeGreaterThan(1);
    expect(viewApi.current.scale.y).toBeGreaterThan(1);
  });

  it('onMove zooms out when spread decreases (factor < 1)', () => {
    const invoker = getOngoingInvoker(touchZoomAction);
    const viewApi = makeViewApi({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    // Start: spread 100
    const handle = invoker.start(makeCtx(viewApi, 100), undefined);

    // Move: spread shrinks to 50 → factor = 50/100 = 0.5
    handle.onMove!(makeMoveCtx({ x: 100, y: 100 }, 50, 100));

    expect(viewApi.current.scale.x).toBeLessThan(1);
    expect(viewApi.current.scale.y).toBeLessThan(1);
  });

  it('onMove pans by the centroid delta when the spread holds steady', () => {
    const invoker = getOngoingInvoker(touchZoomAction);
    const viewApi = makeViewApi({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    // Start centroid is (100, 100) — see makeCtx.
    const handle = invoker.start(makeCtx(viewApi, 100), undefined);

    // Both fingers travel together: centroid moves, spread does not.
    handle.onMove!(makeMoveCtx({ x: 140, y: 125 }, 100, 100));

    expect(viewApi.current.scale).toEqual({ x: 1, y: 1 });
    // Content follows the fingers, so the camera moves the opposite way.
    expect(viewApi.current.x).toBeCloseTo(-40);
    expect(viewApi.current.y).toBeCloseTo(-25);
  });

  it('keeps the world point under the centroid pinned across a pinch-drag', () => {
    const invoker = getOngoingInvoker(touchZoomAction);
    const start: View = { x: 10, y: 20, scale: { x: 2, y: 2 } };
    const viewApi = makeViewApi(start);
    const handle = invoker.start(makeCtx(viewApi, 100), undefined);

    // The world point sitting under the start centroid (100, 100).
    const world = {
      x: 100 / start.scale.x + start.x,
      y: 100 / start.scale.y + start.y,
    };

    // Spread doubles and the centroid slides at the same time.
    handle.onMove!(makeMoveCtx({ x: 160, y: 130 }, 200, 100));

    // That world point should now sit under the new centroid.
    const v = viewApi.current;
    expect((world.x - v.x) * v.scale.x).toBeCloseTo(160);
    expect((world.y - v.y) * v.scale.y).toBeCloseTo(130);
  });

  it('onMove is a no-op when pinch field is absent from multiTouch', () => {
    const invoker = getOngoingInvoker(touchZoomAction);
    const viewApi = makeViewApi({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    const handle = invoker.start(makeCtx(viewApi, 100), undefined);

    const noopCtx: InvocationCtx = {
      world: { x: 0, y: 0 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {},
      multiTouch: { centroid: { x: 100, y: 100 }, spread: 200, rotation: 0 },
      // pinch absent
    };
    handle.onMove!(noopCtx);

    // No change
    expect(viewApi.current.scale).toEqual({ x: 1, y: 1 });
  });

  it('stops a running pan coast when the pinch starts', () => {
    const view = makeViewApi({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    let stopped = 0;
    view.stopDecay = () => { stopped++; };
    getOngoingInvoker(touchZoomAction).start(makeCtx(view), undefined);
    expect(stopped).toBe(1);
  });

  it('takes the first positive spread after a coincident start as the base, still panning', () => {
    const viewApi = makeViewApi({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    const handle = getOngoingInvoker(touchZoomAction).start(makeCtx(viewApi, 0), undefined);
    handle.onMove!(makeMoveCtx({ x: 110, y: 105 }, 20, 0));
    expect(viewApi.current.scale).toEqual({ x: 1, y: 1 });
    expect(viewApi.current.x).toBeCloseTo(-10);
    expect(viewApi.current.y).toBeCloseTo(-5);
    handle.onMove!(makeMoveCtx({ x: 110, y: 105 }, 40, 0));
    expect(viewApi.current.scale).toEqual({ x: 2, y: 2 });
  });

  it('pans on a spread that passes through zero, keeping the last positive spread as the base', () => {
    const viewApi = makeViewApi({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    const handle = getOngoingInvoker(touchZoomAction).start(makeCtx(viewApi, 100), undefined);
    handle.onMove!(makeMoveCtx({ x: 130, y: 100 }, 0, 100));
    expect(viewApi.current.scale).toEqual({ x: 1, y: 1 });
    expect(viewApi.current.x).toBeCloseTo(-30);
    handle.onMove!(makeMoveCtx({ x: 130, y: 100 }, 150, 100));
    expect(viewApi.current.scale).toEqual({ x: 1.5, y: 1.5 });
  });
});
