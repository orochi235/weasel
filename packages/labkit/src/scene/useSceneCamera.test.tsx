import { renderHook } from '@testing-library/react';
import type { SceneCanvasApi } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { CameraView } from '../canvas/CameraInput';
import { CameraPublishContext } from '../canvas/cameraRegistry';
import { atScale } from '../canvas/cameraZoom';
import { useSceneCamera } from './useSceneCamera';

it("reads the host's size in its own px when an ancestor draws it at twice its size", () => {
  const host = document.createElement('div');
  Object.defineProperty(host, 'offsetWidth', { value: 300 });
  Object.defineProperty(host, 'offsetHeight', { value: 200 });
  host.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 600, height: 400 });
  let published: CameraView | null = null;
  const publish = (camera: CameraView) => {
    published = camera;
    return () => {};
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <CameraPublishContext.Provider value={publish}>{children}</CameraPublishContext.Provider>
  );
  renderHook(() => useSceneCamera({ current: null }, { current: host }), { wrapper });
  expect((published as CameraView | null)?.hostSize?.()).toEqual({ width: 300, height: 200 });
});

function publishedWith(
  zoom: Parameters<typeof useSceneCamera>[2],
  start: View = { x: 0, y: 0, scale: { x: 1, y: 1 } },
  fixed = false,
) {
  let view = start;
  const api = {
    getView: () => view,
    setView: (next: View) => {
      view = next;
    },
    subscribeView: () => () => {},
  } as unknown as SceneCanvasApi;
  let published: CameraView | null = null;
  const publish = (camera: CameraView) => {
    published = camera;
    return () => {};
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <CameraPublishContext.Provider value={publish}>{children}</CameraPublishContext.Provider>
  );
  renderHook(() => useSceneCamera({ current: api }, { current: null }, zoom, fixed), { wrapper });
  return { camera: published as unknown as CameraView, view: () => view };
}

describe("the lab's zoom on a scene canvas", () => {
  it("keeps to the canvas's own zoom range", () => {
    const { camera, view } = publishedWith({ min: 0.5, max: 2 });
    expect(camera.zoomRange()).toEqual({ min: 0.5, max: 2 });
    camera.set({ x: 0, y: 0, scale: { x: 8, y: 8 } });
    expect(view().scale).toEqual({ x: 2, y: 2 });
  });

  it("zooms only the canvas's zoom axis, and reads its zoom off that axis", () => {
    const { camera, view } = publishedWith({ axis: 'y' });
    camera.set({ x: 0, y: 0, scale: { x: 2, y: 2 } });
    expect(view().scale).toEqual({ x: 1, y: 2 });
    expect(camera.zoomOf(null)).toBe(2);
  });

  const AT = { x: 100, y: 60 };
  const worldAt = (v: View) => ({ x: AT.x / v.scale.x + v.x, y: AT.y / v.scale.y + v.y });

  it.each([
    ['both', { x: 3, y: -3 }],
    ['x', { x: 3, y: -2 }],
    ['y', { x: 1, y: -3 }],
    [false, { x: 1, y: -2 }],
  ] as const)('sets the scale asked for on each axis it zooms, about the point (%s)', (on, to) => {
    const start: View = { x: 5, y: 7, scale: { x: 1, y: -2 } };
    const { camera, view } = publishedWith(on && { axis: on }, start);
    camera.set(atScale(camera.get(), 3, AT));
    expect(Math.abs(view().scale.x)).toBeCloseTo(to.x);
    expect(view().scale.y).toBeCloseTo(to.y);
    expect(worldAt(view()).x).toBeCloseTo(worldAt(start).x);
    expect(worldAt(view()).y).toBeCloseTo(worldAt(start).y);
  });

  it.each(['both', 'x', false] as const)(
    'leaves an axis already at the scale asked for where it is (%s)',
    (on) => {
      const start: View = { x: 5, y: 7, scale: { x: 1, y: 2 } };
      const { camera, view } = publishedWith(on && { axis: on }, start);
      camera.set(atScale(camera.get(), 1, AT));
      expect(view().scale).toEqual({ x: 1, y: on === 'both' ? 1 : 2 });
      expect(view().x).toBeCloseTo(5);
      expect(worldAt(view()).y).toBeCloseTo(worldAt(start).y);
    },
  );

  it('keeps the point it zooms about when an axis reaches a limit', () => {
    const start: View = { x: 5, y: 7, scale: { x: 1, y: 2 } };
    const { camera, view } = publishedWith({ min: 0.5, max: 4 }, start);
    camera.set(atScale(camera.get(), 9, AT));
    expect(view().scale).toEqual({ x: 4, y: 4 });
    expect(worldAt(view()).x).toBeCloseTo(worldAt(start).x);
    expect(worldAt(view()).y).toBeCloseTo(worldAt(start).y);
  });

  it('pans a canvas with its zoom off, and has no zoom left to give it', () => {
    const { camera, view } = publishedWith(false, { x: 0, y: 0, scale: { x: 2, y: 3 } });
    camera.set({ x: 30, y: 40, scale: { x: 2, y: 3 } });
    expect(view()).toEqual({ x: 30, y: 40, scale: { x: 2, y: 3 } });
    expect(camera.zoomOf(null)).toBe(2);
    expect(camera.zoomRange()).toEqual({ min: 2, max: 2 });
  });

  it('tells its listeners when only the zoom axis moves, which moves the reading', () => {
    const view: View = { x: 0, y: 0, scale: { x: 2, y: 1 } };
    const api = { getView: () => view, subscribeView: () => () => {} } as unknown as SceneCanvasApi;
    let published: CameraView | null = null;
    const publish = (camera: CameraView) => {
      published = camera;
      return () => {};
    };
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CameraPublishContext.Provider value={publish}>{children}</CameraPublishContext.Provider>
    );
    const { rerender } = renderHook(
      ({ axis }: { axis: 'x' | 'y' }) =>
        useSceneCamera({ current: api }, { current: null }, { axis }),
      { wrapper, initialProps: { axis: 'x' } },
    );
    const camera = published as unknown as CameraView;
    let told = 0;
    camera.subscribe?.(() => {
      told += 1;
    });
    expect(camera.zoomOf(null)).toBe(2);
    rerender({ axis: 'y' });
    expect(told).toBe(1);
    expect(camera.zoomOf(null)).toBe(1);
    rerender({ axis: 'y' });
    expect(told).toBe(1);
  });

  it('holds the zoom a canvas with a fixed view is at, and moves nothing', () => {
    const start: View = { x: 5, y: 7, scale: { x: 2, y: 2 } };
    const { camera, view } = publishedWith({ min: 0.5, max: 8 }, start, true);
    expect(camera.zoomRange()).toEqual({ min: 2, max: 2 });
    camera.set(atScale(camera.get(), 4, AT));
    camera.set({ ...start, x: 40 });
    expect(view()).toBe(start);
  });
});
