import { renderHook } from '@testing-library/react';
import type { SceneCanvasApi, View } from '@weasel-js/core';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { CameraView } from '../canvas/CameraInput';
import { CameraPublishContext } from '../canvas/cameraRegistry';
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

function publishedWith(zoom: Parameters<typeof useSceneCamera>[2]) {
  let view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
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
  renderHook(() => useSceneCamera({ current: api }, { current: null }, zoom), { wrapper });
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
});
