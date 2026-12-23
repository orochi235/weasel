import { describe, expect, it } from 'vitest';
import type { ActionDeps, ImmediateInvoker, InvocationCtx, OngoingInvoker } from '@weasel-js/core';
import { cameraBasis, createCamera, type Camera3d } from './camera';
import { createCameraDep } from './createCameraDep';
import { DOLLY_RATE, cameraDollyAction, cameraPanAction } from './tools';
import type { Viewport3d } from './project';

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
