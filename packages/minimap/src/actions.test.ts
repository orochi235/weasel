import { describe, expect, it, vi } from 'vitest';
import type { ViewApi } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { ActionDeps, InvocationCtx } from '@weasel-js/routing';
import { createMinimapCenterAction, createMinimapPanAction, createMinimapTouchZoomAction, createMinimapZoomAction } from './actions';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };

describe('minimap pan', () => {
  it('centers the main view on the release point when the release lands past the last move', () => {
    let main: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const root = { get: () => main, set: (v: View) => { main = v; }, hostSize: () => ({ width: 100, height: 100 }) } as ViewApi;
    const deps = { rootView: root } as unknown as ActionDeps;
    const at = (x: number, y: number): InvocationCtx => ({
      world: { x, y }, screen: { x, y }, modifiers: MODS, deps, drag: { start: { x: 0, y: 0 }, current: { x, y }, delta: { x, y } },
    });
    const inv = createMinimapPanAction().invoker;
    if (inv?.timing !== 'ongoing') throw new Error('not ongoing');
    const handle = inv.start(at(0, 0), undefined);
    handle.onMove?.(at(10, 10));
    handle.onEnd?.(at(300, 200), 'commit');
    expect(main.x + 50).toBeCloseTo(300);
    expect(main.y + 50).toBeCloseTo(200);
  });
});

describe('a minimap input catches the main camera', () => {
  /** A main camera coasting from a fling, as `<SceneCanvas>` wires one. */
  function coasting() {
    let main: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const stopDecay = vi.fn();
    const root = {
      get: () => main, set: (v: View) => { main = v; }, hostSize: () => ({ width: 100, height: 100 }), stopDecay,
    } as unknown as ViewApi;
    const view = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), set: () => {} } as unknown as ViewApi;
    return { stopDecay, deps: { rootView: root, view } as unknown as ActionDeps };
  }
  const ctx = (deps: ActionDeps, extra: Partial<InvocationCtx> = {}): InvocationCtx => ({
    world: { x: 5, y: 5 }, screen: { x: 5, y: 5 }, modifiers: MODS, deps, ...extra,
  });

  it('stops its coast on a press, a drag, a wheel and a touch pinch', () => {
    const immediate = (a: ReturnType<typeof createMinimapZoomAction>, deps: ActionDeps, params: object) => {
      if (a.invoker?.timing !== 'immediate') throw new Error('not immediate');
      a.invoker.run(deps as never, params as never);
    };
    const ongoing = (a: ReturnType<typeof createMinimapZoomAction>, c: InvocationCtx) => {
      if (a.invoker?.timing !== 'ongoing') throw new Error('not ongoing');
      a.invoker.start(c, undefined);
    };
    const press = coasting();
    immediate(createMinimapCenterAction(), press.deps, { world: { x: 5, y: 5 } });
    expect(press.stopDecay).toHaveBeenCalled();
    const pan = coasting();
    ongoing(createMinimapPanAction(), ctx(pan.deps));
    expect(pan.stopDecay).toHaveBeenCalled();
    const wheel = coasting();
    immediate(createMinimapZoomAction(), wheel.deps, { world: { x: 5, y: 5 }, deltaY: -100 });
    expect(wheel.stopDecay).toHaveBeenCalled();
    const pinch = coasting();
    ongoing(createMinimapTouchZoomAction(), ctx(pinch.deps, { multiTouch: { spread: 10, centroid: { x: 5, y: 5 } } as never }));
    expect(pinch.stopDecay).toHaveBeenCalled();
  });

  it('leaves the coast alone on a wheel that zooms nothing', () => {
    const { stopDecay, deps } = coasting();
    const a = createMinimapZoomAction();
    if (a.invoker?.timing !== 'immediate') throw new Error('not immediate');
    a.invoker.run(deps as never, { world: { x: 5, y: 5 }, deltaY: 0 } as never);
    expect(stopDecay).not.toHaveBeenCalled();
  });
});
