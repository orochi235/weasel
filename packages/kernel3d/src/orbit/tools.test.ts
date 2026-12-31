import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  toolGaps, type ActionDeps, type ImmediateInvoker, type InvocationCtx, type OngoingInvoker,
} from '@weasel-js/routing';
import { createCamera, type Camera3d } from './camera';
import type { Camera3dDep } from './cameraDep';
import { ORBIT_RATE, cameraDollyAction, cameraHomeAction, cameraOrbitAction, cameraPanAction, cameraPinchDollyAction, useOrbitTool } from './tools';
import { KERNEL3D_TOOLS, useKernel3dTools } from '../toolSets';

describe('useOrbitTool', () => {
  it('returns the same tool on every render', () => {
    // A new object per render makes useTools rebuild its ToolsApi every render,
    // which loops a canvas whose onToolsCreated sets state.
    const { result, rerender } = renderHook(() => useOrbitTool());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it('carries the actions its bindings name', () => {
    const { result } = renderHook(() => useOrbitTool());
    expect(result.current.actions).toEqual([cameraOrbitAction, cameraPanAction]);
  });

  it('is a complete tool, its glyph drawn here', () => {
    const { result } = renderHook(() => useOrbitTool());
    expect(toolGaps(result.current, () => false)).toEqual([]);
    expect(result.current.presentation?.icon).toBe('kernel3d:orbit');
  });
});

describe('useKernel3dTools', () => {
  it('keys every tool in KERNEL3D_TOOLS by its id, the same object each render', () => {
    const { result, rerender } = renderHook(() => useKernel3dTools());
    const first = result.current;
    expect(Object.keys(first)).toEqual([...KERNEL3D_TOOLS.members]);
    rerender();
    expect(result.current).toBe(first);
  });
});

function depsFor(init: Partial<Camera3d>, extra: Partial<Camera3dDep> = {}) {
  let camera = createCamera(init);
  const camera3d: Camera3dDep = {
    get: () => camera,
    set: (c) => { camera = c; },
    size: () => ({ width: 800, height: 600 }),
    ...extra,
  };
  return { deps: { camera3d } as unknown as ActionDeps, camera: () => camera };
}

const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };
const ctxOf = (deps: ActionDeps, more: Partial<InvocationCtx> = {}) =>
  ({ world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: NO_MODS, deps, ...more }) as InvocationCtx;
const run = (action: typeof cameraDollyAction, deps: ActionDeps, params?: Record<string, unknown>) =>
  (action.invoker as ImmediateInvoker).run(deps, params);

describe('camera.dolly', () => {
  it('holds to the dep limits rather than the defaults', () => {
    const { deps, camera } = depsFor({ distance: 1000 }, { limits: () => ({ maxDistance: 1e6 }) });
    run(cameraDollyAction, deps, { deltaY: 100 });
    expect(camera().distance).toBeGreaterThan(1000);
  });

  it('dollies about the point under the pointer, the middle leaving the target put', () => {
    const middle = depsFor({ distance: 10 });
    run(cameraDollyAction, middle.deps, { deltaY: -100, clientX: 400, clientY: 300 });
    expect(middle.camera().target).toEqual({ x: 0, y: 0, z: 0 });
    const right = depsFor({ distance: 10 });
    run(cameraDollyAction, right.deps, { deltaY: -100, clientX: 700, clientY: 300 });
    // In toward a point right of the middle: at yaw 0 the target moves to +x.
    expect(right.camera().distance).toBeLessThan(10);
    expect(right.camera().target.x).toBeGreaterThan(0);
  });

  it('reads the pointer from the pane origin, for a pane offset on its canvas', () => {
    const plain = depsFor({ distance: 10 });
    run(cameraDollyAction, plain.deps, { deltaY: -100, clientX: 700, clientY: 100 });
    const offset = depsFor({ distance: 10 }, { origin: () => ({ x: 300, y: 50 }) });
    run(cameraDollyAction, offset.deps, { deltaY: -100, clientX: 1000, clientY: 150 });
    expect(offset.camera()).toEqual(plain.camera());
  });

  it('dollies in on a Safari pinch that spreads', () => {
    const { deps, camera } = depsFor({ distance: 10 });
    run(cameraDollyAction, deps, { scale: 2 });
    expect(camera().distance).toBeCloseTo(5);
  });

  it('binds the ctrl+wheel a trackpad pinch arrives as', () => {
    const specs = (cameraDollyAction.defaultBinding as { spec: { kind: string; mods?: object } }[])
      .map((b) => b.spec);
    expect(specs).toContainEqual({ kind: 'wheel', mods: { ctrl: true } });
  });
});

describe('camera.pan', () => {
  it('moves the target and nothing else, from the camera the drag began on', () => {
    const { deps, camera } = depsFor({ distance: 10 });
    const handle = (cameraPanAction.invoker as OngoingInvoker).start(ctxOf(deps), undefined);
    const drag = (dx: number) => ctxOf(deps, {
      drag: { start: { x: 0, y: 0 }, current: { x: dx, y: 0 }, delta: { x: dx, y: 0 }, screenDelta: { x: dx, y: 0 } },
    } as Partial<InvocationCtx>);
    handle.onMove?.(drag(10));
    handle.onMove?.(drag(20));
    // Dragging right brings the scene right, so the target goes left: -x at yaw 0.
    const twenty = camera().target.x;
    expect(twenty).toBeLessThan(0);
    handle.onMove?.(drag(10));
    expect(camera().target.x).toBeCloseTo(twenty / 2);
    expect(camera().distance).toBe(10);
  });
});

describe('camera.orbit', () => {
  it('turns to where the pointer was released, when no move delivered it', () => {
    const { deps, camera } = depsFor({ distance: 10 });
    const handle = (cameraOrbitAction.invoker as OngoingInvoker).start(ctxOf(deps), undefined);
    const drag = (dx: number) => ctxOf(deps, {
      drag: { start: { x: 0, y: 0 }, current: { x: dx, y: 0 }, delta: { x: dx, y: 0 }, screenDelta: { x: dx, y: 0 } },
    } as Partial<InvocationCtx>);
    handle.onMove?.(drag(20));
    handle.onEnd?.(drag(35), 'commit');
    expect(camera().yaw).toBeCloseTo(-35 * ORBIT_RATE);
  });
});

describe('a camera drag the camera changes under', () => {
  const dragTo = (deps: ActionDeps, dx: number) => ctxOf(deps, {
    drag: { start: { x: 0, y: 0 }, current: { x: dx, y: 0 }, delta: { x: dx, y: 0 }, screenDelta: { x: dx, y: 0 } },
  } as Partial<InvocationCtx>);

  it('keeps a wheel dolly made mid-orbit, and turns on from where it was', () => {
    const { deps, camera } = depsFor({ distance: 10 });
    const handle = (cameraOrbitAction.invoker as OngoingInvoker).start(ctxOf(deps), undefined);
    handle.onMove?.(dragTo(deps, 10));
    const yaw = camera().yaw;
    run(cameraDollyAction, deps, { deltaY: 200 });
    const dollied = camera().distance;
    expect(dollied).toBeGreaterThan(10);
    handle.onMove?.(dragTo(deps, 20));
    expect(camera().distance).toBeCloseTo(dollied);
    expect(camera().yaw).toBeCloseTo(2 * yaw);
  });

  it('keeps a camera set mid-pan, and pans on from it', () => {
    const { deps, camera } = depsFor({ distance: 10 });
    const handle = (cameraPanAction.invoker as OngoingInvoker).start(ctxOf(deps), undefined);
    handle.onMove?.(dragTo(deps, 10));
    (deps.camera3d as Camera3dDep).set(createCamera({ distance: 10, target: { x: 0, y: 5, z: 0 } }));
    handle.onMove?.(dragTo(deps, 10));
    expect(camera().target).toEqual({ x: 0, y: 5, z: 0 });
  });

  it('keeps a dolly made mid-pinch', () => {
    const { deps, camera } = depsFor({ distance: 10 });
    const handle = (cameraPinchDollyAction.invoker as OngoingInvoker).start(
      ctxOf(deps, { multiTouch: { spread: 100 } } as Partial<InvocationCtx>),
      undefined,
    );
    const spreadTo = (s: number) =>
      ctxOf(deps, { multiTouch: { pinch: { currentSpread: s } } } as Partial<InvocationCtx>);
    handle.onMove?.(spreadTo(200));
    expect(camera().distance).toBeCloseTo(5);
    (deps.camera3d as Camera3dDep).set({ ...camera(), yaw: 1 });
    handle.onMove?.(spreadTo(400));
    expect(camera().yaw).toBe(1);
    expect(camera().distance).toBeCloseTo(2.5);
  });

  it('turns on from a home set mid-orbit that is the camera the orbit began on (shrunk)', () => {
    const home = createCamera({ distance: 10 });
    const { deps, camera } = depsFor({}, { home: () => home });
    run(cameraHomeAction, deps);
    const handle = (cameraOrbitAction.invoker as OngoingInvoker).start(ctxOf(deps), undefined);
    handle.onMove?.(dragTo(deps, 10));
    run(cameraHomeAction, deps);
    handle.onMove?.(dragTo(deps, 30));
    expect(camera().yaw).toBeCloseTo(-20 * 0.006);
  });

  it('reads a host that has not yet caught up with its own last set as unchanged', () => {
    let held = createCamera({ distance: 10 });
    let pending: ReturnType<typeof createCamera> | null = null;
    const camera3d: Camera3dDep = {
      // As a React host's ref, which takes the value on the next render.
      get: () => held,
      set: (c) => { pending = c; },
      size: () => ({ width: 800, height: 600 }),
    };
    const deps = { camera3d } as unknown as ActionDeps;
    const handle = (cameraOrbitAction.invoker as OngoingInvoker).start(ctxOf(deps), undefined);
    handle.onMove?.(dragTo(deps, 10));
    const once = pending!;
    handle.onMove?.(dragTo(deps, 20));
    held = pending!;
    handle.onMove?.(dragTo(deps, 30));
    expect(pending!.yaw).toBeCloseTo(3 * once.yaw);
  });
});

describe('a camera drag on a host that lands its writes late', () => {
  it('reads a host showing a write of its own from before its last as unchanged', () => {
    let held = createCamera({ distance: 10 });
    const sets: Camera3d[] = [];
    const camera3d: Camera3dDep = {
      get: () => held,
      set: (c) => { sets.push(c); },
      size: () => ({ width: 800, height: 600 }),
    };
    const deps = { camera3d } as unknown as ActionDeps;
    const dragTo = (dx: number) => ctxOf(deps, {
      drag: { start: { x: 0, y: 0 }, current: { x: dx, y: 0 }, delta: { x: dx, y: 0 }, screenDelta: { x: dx, y: 0 } },
    } as Partial<InvocationCtx>);
    const handle = (cameraOrbitAction.invoker as OngoingInvoker).start(ctxOf(deps), undefined);
    handle.onMove?.(dragTo(10));
    handle.onMove?.(dragTo(20));
    held = sets[0]!;
    handle.onMove?.(dragTo(30));
    expect(sets.at(-1)!.yaw).toBeCloseTo(3 * sets[0]!.yaw);
  });
});

describe('a camera drag told its cameras by value', () => {
  const dragTo = (deps: ActionDeps, dx: number, dy = 0) => ctxOf(deps, {
    drag: { start: { x: 0, y: 0 }, current: { x: dx, y: dy }, delta: { x: dx, y: dy }, screenDelta: { x: dx, y: dy } },
  } as Partial<InvocationCtx>);
  const copyOf = (c: Camera3d): Camera3d => ({ ...c, target: { ...c.target } });
  /** A host handing out copies, whose writes land at once or, `deferred`, when `render` is called. */
  function copying(deferred: boolean) {
    let shown = createCamera({ distance: 10 });
    let pending = shown;
    const { deps } = depsFor({}, {
      get: () => copyOf(shown),
      set: (c) => { pending = c; if (!deferred) shown = c; },
    });
    const handle = (cameraOrbitAction.invoker as OngoingInvoker).start(ctxOf(deps), undefined);
    return { drag: (dx: number, dy = 0) => handle.onMove?.(dragTo(deps, dx, dy)), render: () => { shown = pending; }, last: () => pending };
  }

  it('turns on from a camera of its own that another writer set again', () => {
    const { deps, camera } = depsFor({ distance: 10 });
    const handle = (cameraOrbitAction.invoker as OngoingInvoker).start(ctxOf(deps), undefined);
    handle.onMove?.(dragTo(deps, 10));
    const saved = camera();
    handle.onMove?.(dragTo(deps, 20));
    (deps.camera3d as Camera3dDep).set(saved);
    handle.onMove?.(dragTo(deps, 25));
    expect(camera().yaw).toBeCloseTo(-15 * ORBIT_RATE);
  });

  it.each([false, true])('stays at the pitch limit until the pointer is back past it, on a host handing out copies (deferred: %s)', (deferred) => {
    const host = copying(deferred);
    host.drag(0, 400);
    host.render();
    const limit = host.last().pitch;
    host.drag(0, 380);
    host.render();
    expect(host.last().pitch).toBe(limit);
    host.drag(0, 100);
    expect(host.last().pitch).toBeCloseTo(100 * ORBIT_RATE);
  });

  it('loses no movement between renders of a deferred host handing out copies', () => {
    const host = copying(true);
    for (const dx of [10, 20, 30]) host.drag(dx);
    host.render();
    for (const dx of [40, 50]) host.drag(dx);
    expect(host.last().yaw).toBeCloseTo(-50 * ORBIT_RATE);
  });

  it('is not taken for caught up by a move that leaves the camera as the host already shows it', () => {
    let shown = createCamera({ distance: 10 });
    const sets: Camera3d[] = [];
    const { deps } = depsFor({}, { get: () => shown, set: (c) => { sets.push(c); } });
    const handle = (cameraOrbitAction.invoker as OngoingInvoker).start(ctxOf(deps), undefined);
    handle.onMove?.(dragTo(deps, 10));
    handle.onMove?.(dragTo(deps, 0));
    shown = sets[0]!;
    handle.onMove?.(dragTo(deps, 30));
    expect(sets.at(-1)!.yaw).toBeCloseTo(-30 * ORBIT_RATE);
  });
});

describe('camera.pinchDolly', () => {
  it('dollies by the ratio of the spread', () => {
    const { deps, camera } = depsFor({ distance: 10 });
    const handle = (cameraPinchDollyAction.invoker as OngoingInvoker).start(
      ctxOf(deps, { multiTouch: { spread: 100 } } as Partial<InvocationCtx>),
      undefined,
    );
    handle.onMove?.(ctxOf(deps, { multiTouch: { pinch: { currentSpread: 200 } } } as Partial<InvocationCtx>));
    expect(camera().distance).toBeCloseTo(5);
  });

  it('reads the centroid as view-local, untouched by the pane origin the wheel subtracts', () => {
    const pinch = (extra: Partial<Camera3dDep>, centroid: { x: number; y: number }) => {
      const { deps, camera } = depsFor({ distance: 10 }, extra);
      const handle = (cameraPinchDollyAction.invoker as OngoingInvoker).start(
        ctxOf(deps, { multiTouch: { spread: 100, centroid } } as Partial<InvocationCtx>),
        undefined,
      );
      handle.onMove?.(ctxOf(deps, { multiTouch: { pinch: { currentSpread: 200 } } } as Partial<InvocationCtx>));
      return camera();
    };
    const plain = pinch({}, { x: 700, y: 100 });
    expect(plain.target.x).toBeGreaterThan(0);
    expect(pinch({ origin: () => ({ x: 300, y: 50 }) }, { x: 700, y: 100 })).toEqual(plain);
  });
});

describe('camera.home', () => {
  it('sets the dep to its home, and does nothing without one', () => {
    const home = createCamera({ yaw: 1 });
    const a = depsFor({}, { home: () => home });
    run(cameraHomeAction, a.deps);
    expect(a.camera()).toBe(home);
    const b = depsFor({ yaw: 2 });
    run(cameraHomeAction, b.deps);
    expect(b.camera().yaw).toBe(2);
  });
});

describe('a camera action with no camera to move', () => {
  const none = {} as ActionDeps;

  it('hands a drag or a pinch on with an empty handle', () => {
    for (const action of [cameraOrbitAction, cameraPanAction, cameraPinchDollyAction]) {
      const handle = (action.invoker as OngoingInvoker).start(
        ctxOf(none, { multiTouch: { spread: 100 } } as Partial<InvocationCtx>),
        undefined,
      );
      expect(handle).toEqual({});
    }
  });

  it('passes on a wheel, a pinch or a double click it does nothing with', () => {
    expect(run(cameraDollyAction, none, { deltaY: 100 })).toBe('pass');
    expect(run(cameraHomeAction, none)).toBe('pass');
    expect(run(cameraHomeAction, depsFor({}).deps)).toBe('pass');
  });

  it('passes on a wheel that moves only sideways, leaving the camera as it was', () => {
    const { deps, camera } = depsFor({ distance: 10 });
    const before = camera();
    expect(run(cameraDollyAction, deps, { deltaX: 40, deltaY: 0 })).toBe('pass');
    expect(camera()).toBe(before);
  });
});
