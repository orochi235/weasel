import { describe, expect, it } from 'vitest';
import type { ActionDeps, ImmediateInvoker, InvocationCtx, OngoingInvoker } from '@weasel-js/core';
import { cameraBasis, createCamera, type Camera3d } from './camera';
import { createCameraDep } from './createCameraDep';
import { DOLLY_RATE, cameraDollyAction, cameraPanAction } from './tools';
import type { Viewport3d } from '../projection/project';

const Z_UP = { x: 0, y: 0, z: 1 };
const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };

function panRight(deps: ActionDeps, px: number): void {
  const ctx = { world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: NO_MODS, deps } as InvocationCtx;
  const handle = (cameraPanAction.invoker as OngoingInvoker).start(ctx, undefined);
  handle.onMove!({ ...ctx, drag: { start: { x: 0, y: 0 }, current: { x: px, y: 0 }, delta: { x: px, y: 0 }, screenDelta: { x: px, y: 0 } } } as unknown as InvocationCtx);
}

describe('createCameraDep', () => {
  it('reads the camera and pane the world casts through, and slides a pan across the world\'s up', () => {
    let camera: Camera3d = createCamera({ pitch: 0.4, yaw: 0.7, distance: 10 });
    const world = { up: Z_UP, viewport: (): Viewport3d => ({ camera, width: 800, height: 600 }) };
    const dep = createCameraDep(world, { set: (c) => { camera = c; } });
    expect(dep.get()).toBe(camera);
    expect(dep.size()).toEqual({ width: 800, height: 600 });

    const before = camera;
    panRight({ camera3d: dep } as unknown as ActionDeps, 100);
    const moved = { x: camera.target.x - before.target.x, y: camera.target.y - before.target.y, z: camera.target.z - before.target.z };
    // A pan right slides the target left along the screen's right as a z-up world draws it: nothing along up.
    const { right } = cameraBasis(before, Z_UP);
    expect(moved.z).toBeCloseTo(0, 12);
    expect(moved.x * right.x + moved.y * right.y).toBeLessThan(0);
  });

  it('reads the camera of the view it names', () => {
    const left = createCamera({ yaw: 1 });
    const right = createCamera({ yaw: -1 });
    const world = { viewport: (id?: string | null): Viewport3d => ({ camera: id === 'r' ? right : left, width: 10, height: 10 }) };
    expect(createCameraDep(world, { set: () => {}, viewId: 'r' }).get()).toBe(right);
  });

  it('answers its own write until the world shows another camera, so wheel samples before a render all count', () => {
    let shown: Camera3d = createCamera({ distance: 10 });
    let landing: Camera3d | null = null;
    const dep = createCameraDep(
      { viewport: (): Viewport3d => ({ camera: shown, width: 800, height: 600 }) },
      // As a React host's state, which the world shows on its next render.
      { set: (c) => { landing = c; } },
    );
    const deps = { camera3d: dep } as unknown as ActionDeps;
    const wheel = () => (cameraDollyAction.invoker as ImmediateInvoker).run(deps, { deltaY: 100 });
    wheel();
    wheel();
    expect(landing!.distance).toBeCloseTo(10 * Math.exp(2 * 100 * DOLLY_RATE), 9);
    shown = landing!;
    expect(dep.get()).toBe(shown);
    const other = createCamera({ yaw: 1 });
    shown = other;
    expect(dep.get()).toBe(other);
  });

  describe('over a host that lands its writes later', () => {
    /** A host whose `land` shows the oldest write it has not shown, answering each read with a copy when `copies`. */
    function lagging(copies: boolean) {
      let shown: Camera3d = createCamera({ distance: 10 });
      const queue: Camera3d[] = [];
      const dep = createCameraDep(
        { viewport: (): Viewport3d => ({ camera: copies ? { ...shown, target: { ...shown.target } } : shown, width: 800, height: 600 }) },
        { set: (c) => { queue.push(c); } },
      );
      const deps = { camera3d: dep } as unknown as ActionDeps;
      return {
        dep, deps, queue,
        land: () => { shown = queue.shift()!; },
        show: (c: Camera3d) => { shown = c; },
        wheel: () => (cameraDollyAction.invoker as ImmediateInvoker).run(deps, { deltaY: 100 }),
      };
    }
    const after = (samples: number) => 10 * Math.exp(samples * 100 * DOLLY_RATE);

    for (const copies of [false, true]) {
      it(`counts every wheel sample while an earlier write lands, ${copies ? 'reading copies' : 'reading its own object'}`, () => {
        const host = lagging(copies);
        host.wheel();
        host.wheel();
        host.land();
        host.wheel();
        expect(host.queue.at(-1)!.distance).toBeCloseTo(after(3), 9);
        host.land();
        host.land();
        expect(host.dep.get().distance).toBeCloseTo(after(3), 9);
      });

      it(`takes another writer's camera mid-sequence, ${copies ? 'reading copies' : 'reading its own object'}`, () => {
        const host = lagging(copies);
        host.wheel();
        host.wheel();
        const other = createCamera({ distance: 50, yaw: 1 });
        host.show(other);
        expect(host.dep.get()).toEqual(other);
        host.wheel();
        expect(host.queue.at(-1)).toMatchObject({ yaw: 1, distance: expect.closeTo(50 * Math.exp(100 * DOLLY_RATE), 9) });
      });
    }

    it('drags as one gesture over a host that copies and lags', () => {
      const steady = lagging(false);
      const host = lagging(true);
      const [a, b] = [steady, host].map(({ deps }) => {
        const ctx = { world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: NO_MODS, deps } as InvocationCtx;
        return (cameraPanAction.invoker as OngoingInvoker).start(ctx, undefined);
      });
      const at = (x: number) => ({ drag: { delta: { x, y: 0 }, screenDelta: { x, y: 0 } } }) as unknown as InvocationCtx;
      for (const x of [10, 25, 60]) {
        a!.onMove!(at(x));
        b!.onMove!(at(x));
        if (x === 25) host.land();
      }
      expect(host.queue.at(-1)).toEqual(steady.queue.at(-1));
    });
  });

  it('reads a viewport that hands out copies of its camera as unchanged until it shows another', () => {
    let shown: Camera3d = createCamera({ distance: 10 });
    const dep = createCameraDep(
      { viewport: (): Viewport3d => ({ camera: { ...shown, target: { ...shown.target } }, width: 800, height: 600 }) },
      { set: () => {} },
    );
    const next = createCamera({ distance: 20 });
    dep.set(next);
    expect(dep.get()).toBe(next);
    shown = createCamera({ distance: 30 });
    expect(dep.get().distance).toBe(30);
  });

  it('answers the world once a write has landed, though the world goes back to the camera it showed before', () => {
    const first = createCamera({ distance: 10 });
    let shown = first;
    const dep = createCameraDep({ viewport: (): Viewport3d => ({ camera: shown, width: 800, height: 600 }) }, { set: (c) => { shown = c; } });
    dep.set(createCamera({ distance: 20 }));
    shown = first;
    expect(dep.get()).toBe(first);
  });

  it('calls its options as methods of the options object, so they keep their receiver', () => {
    const opts = {
      camera: createCamera({ yaw: 1 }),
      set(this: { camera: Camera3d }, c: Camera3d) { this.camera = c; },
      home(this: { camera: Camera3d }) { return this.camera; },
    };
    const dep = createCameraDep({ viewport: (): Viewport3d => ({ camera: opts.camera, width: 10, height: 10 }) }, opts);
    const next = createCamera({ yaw: -1 });
    dep.set(next);
    expect(opts.camera).toBe(next);
    expect(dep.home!()).toBe(next);
  });
});

it.each([false, true])('keeps the latest write when a camera value recurs (copy: %s)', (copy) => {
  const a = createCamera({ yaw: 1 });
  const b = createCamera({ yaw: 2 });
  const last = { ...a };
  let shown = a;
  const dep = createCameraDep({ viewport: () => ({ camera: shown, width: 10, height: 10 }) }, { set: () => {} });
  dep.set(b);
  dep.set(last);
  shown = copy ? { ...b } : b;
  expect(dep.get()).toBe(last);
  shown = copy ? { ...last } : last;
  expect(dep.get()).toBe(last);
});

it('keeps answering the newest write if the viewport stays at its original camera', () => {
  const shown = createCamera({ yaw: 0 });
  const dep = createCameraDep({ viewport: () => ({ camera: shown, width: 10, height: 10 }) }, { set: () => {} });
  for (let i = 1; i < 300; i++) {
    const next = createCamera({ yaw: i / 100 });
    dep.set(next);
    expect(dep.get()).toBe(next);
  }
});

it('answers with the accepted camera and then honors a refusal', () => {
  const shown = createCamera({ yaw: 0 });
  const accepted = createCamera({ yaw: 1 });
  let accept = true;
  const dep = createCameraDep({ viewport: () => ({ camera: shown, width: 10, height: 10 }) }, {
    set: () => accept ? accepted : false,
  });
  dep.set(createCamera({ yaw: 2 }));
  expect(dep.get()).toBe(accepted);
  accept = false;
  dep.set(createCamera({ yaw: 3 }));
  expect(dep.get()).toBe(shown);
});
