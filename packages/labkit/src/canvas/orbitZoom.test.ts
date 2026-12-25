import { createCamera } from '@weasel-js/kernel3d';
import { describe, expect, it } from 'vitest';
import { orbitZoomView } from './orbitZoom';

describe('orbitZoomView', () => {
  it("reads a stored view's zoom inside the orbit's own limits, as `get` does", () => {
    const home = createCamera({ distance: 100 });
    const now = createCamera({ distance: 1000 });
    const view = orbitZoomView({
      get: () => now,
      set: () => {},
      home: () => home,
      limits: () => ({ maxDistance: 2000 }),
      hostSize: () => null,
    });
    expect(view.get().scale.x).toBeCloseTo(0.1);
    expect(view.zoomOf(now)).toBeCloseTo(0.1);
  });

  it('says its zoom is no scale of the world, so no scale bar reads it', () => {
    const camera = createCamera({ distance: 10 });
    const view = orbitZoomView({
      get: () => camera,
      set: () => {},
      home: () => camera,
      limits: () => ({}),
      hostSize: () => null,
    });
    expect(view.zoomIsWorldScale).toBe(false);
  });

  it('reads a retained view outside the distance limits as `get` does', () => {
    const home = createCamera({ distance: 10 });
    const now = createCamera({ distance: 5 });
    const view = orbitZoomView({
      get: () => now,
      set: () => {},
      home: () => home,
      limits: () => ({ maxDistance: 4 }),
      hostSize: () => null,
    });
    expect(view.get().scale.x).toBeCloseTo(2);
    expect(view.zoomOf(now)).toBeCloseTo(2);
  });

  it('reads zoom against the opening distance when the orbit has no home', () => {
    let now = createCamera({ distance: 10 });
    const view = orbitZoomView({
      get: () => now,
      set: (next) => {
        now = next;
      },
      home: () => null,
      limits: () => ({}),
      hostSize: () => null,
    });
    expect(view.get().scale.x).toBeCloseTo(1);
    view.set({ x: 0, y: 0, scale: { x: 2, y: 2 } });
    expect(now.distance).toBeCloseTo(5);
    expect(view.get().scale.x).toBeCloseTo(2);
    view.set({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    expect(now.distance).toBeCloseTo(10);
  });

  it('moves the distance alone, keeping a pitch its limits have since narrowed past', () => {
    let now = createCamera({ distance: 10, pitch: 0.6, yaw: 0.3 });
    const view = orbitZoomView({
      get: () => now,
      set: (next) => {
        now = next;
      },
      home: () => createCamera({ distance: 10 }),
      limits: () => ({ maxPitch: 0.4, minDistance: 4 }),
      hostSize: () => null,
    });
    view.set({ x: 0, y: 0, scale: { x: 4, y: 4 } });
    expect(now.distance).toBe(4);
    expect(now.pitch).toBe(0.6);
    expect(now.yaw).toBe(0.3);
  });
});
