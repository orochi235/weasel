import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { translate } from '@weasel-js/geom';
import { loadFontOutlines, registerFontOutlines, unregisterFontOutlines } from '@weasel-js/font';
import { createScene } from 'core/scene/scene';
import { effectivePose } from 'core/scene/posing/effectivePose';
import type { RectPose } from 'core/scene/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { View } from 'core/viewport/view';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { paintsOwnIn, useContentBounds } from './useContentBounds';

describe('useContentBounds', () => {
  it('boxes the content again when the bounds source changes, with the scene unchanged', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: null });
    const box = (size: number) => (): Bounds => ({ x: 0, y: 0, width: size, height: size });
    const { result, rerender } = renderHook(({ boundsOf }) => useContentBounds<RectPose>({
      scene: scene as never, boundsOf, boundsOfPose: () => null,
      adapter: { getPose: (id) => scene.get(id as never)!.pose },
      gestureSource: undefined, previewPoseExtra: undefined,
    }), { initialProps: { boundsOf: box(10) } });
    expect(result.current()?.width).toBe(10);
    rerender({ boundsOf: box(40) });
    expect(result.current()?.width).toBe(40);
  });

  it('boxes the content again when the adapter changes the pose copies are drawn from', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = scene.add({
      kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: null,
      copiesFromPose: (pose) => [translate((pose as RectPose).x, 0)],
    });
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: null, parent: g });
    const boundsOf = (): Bounds => ({ x: 0, y: 0, width: 10, height: 10 });
    const adapterAt = (x: number) => ({ getPose: (id: string) => ({ ...scene.get(id as never)!.pose, x }) });
    const { result, rerender } = renderHook(({ adapter }) => useContentBounds<RectPose>({
      scene: scene as never, boundsOf, boundsOfPose: () => null, adapter,
      gestureSource: undefined, previewPoseExtra: undefined,
    }), { initialProps: { adapter: adapterAt(100) } });
    expect(result.current()?.width).toBe(110);
    rerender({ adapter: adapterAt(200) });
    expect(result.current()?.width).toBe(210);
  });

  it('refreshes content bounds when the canvas excludes a layer', () => {
    const scene = createScene<null, 'main' | 'ref', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'ref' }] });
    const art = { x: 0, y: 0, width: 10, height: 10 };
    scene.add({ kind: 'mark', layer: 'main', pose: art, data: null });
    scene.add({ kind: 'mark', layer: 'ref', pose: { ...art, x: 90 }, data: null });
    let showReference = true;
    const { result } = renderHook(() => useContentBounds<RectPose>({
      scene: scene as never, boundsOf: (id) => scene.get(id as never)!.pose, boundsOfPose: () => null,
      layerIsPainted: (layer) => layer !== 'ref' || showReference,
      adapter: { getPose: (id) => scene.get(id as never)!.pose },
      gestureSource: undefined, previewPoseExtra: undefined,
    }));
    expect(result.current()?.width).toBe(100);
    showReference = false;
    expect(result.current()).toEqual(art);
  });

  it('reaches the copies a group draws', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = scene.add({
      kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: null,
      copiesFromPose: () => [translate(100, 0)],
    });
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: null, parent: g });
    const { result } = renderHook(() => useContentBounds<RectPose>({
      scene: scene as never, boundsOf: () => ({ x: 0, y: 0, width: 10, height: 10 }), boundsOfPose: () => null,
      adapter: { getPose: (id) => scene.get(id as never)!.pose },
      gestureSource: undefined, previewPoseExtra: undefined,
    }));
    expect(result.current()).toEqual({ x: 0, y: 0, width: 110, height: 10 });
  });

  describe('of a group that clips its children', () => {
    const clippedScene = () => {
      const scene = createScene<null, 'main' | 'far', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'far', parallax: { pan: 0.5 } }] });
      const g = scene.add({
        kind: 'group', layer: 'far', pose: { x: 0, y: 0, width: 400, height: 10 }, data: null,
        clipFromPose: () => ({ kind: 'rect', x: 0, y: 0, width: 50, height: 50 }),
      });
      scene.add({ kind: 'mark', layer: 'far', pose: { x: 0, y: 0, width: 400, height: 10 }, data: null, parent: g });
      return scene;
    };
    const read = (own: boolean) => {
      const scene = clippedScene();
      // As `useScenePickers` answers, a plane 50 to the right of where the camera has it.
      const at = (id: string): Bounds => ({ ...scene.get(id as never)!.pose, x: 50 });
      const { result } = renderHook(() => useContentBounds<RectPose>({
        scene: scene as never, boundsOf: at, boundsOfPose: () => null,
        ...(own ? { ownBoundsOf: (id: string, clips: boolean) => (clips ? null : at(id)) } : {}),
        adapter: { getPose: (id) => scene.get(id as never)!.pose }, getView: () => ({ x: 100, y: 0, scale: { x: 1, y: 1 } }),
        gestureSource: undefined, previewPoseExtra: undefined,
      }));
      return result.current();
    };
    it('leaves out what the clip cuts away, the clip read in the plane of its layer', () => {
      expect(read(true)).toEqual({ x: 50, y: 0, width: 50, height: 10 });
    });
    it('counts the whole box where one box is all the canvas is told', () => {
      expect(read(false)).toEqual({ x: 50, y: 0, width: 400, height: 10 });
    });
  });

  it('turns a copy about the point its layer\'s plane has it, not the camera\'s', () => {
    const scene = createScene<null, 'far', RectPose>({ systemLayers: [{ id: 'far', parallax: { pan: 0.5 } }] });
    const g = scene.add({
      kind: 'group', layer: 'far', pose: { x: 0, y: 0, width: 0, height: 0 }, data: null, copiesFromPose: () => [[-1, 0, 0, -1, 0, 0]],
    });
    scene.add({ kind: 'mark', layer: 'far', pose: { x: 0, y: 0, width: 10, height: 10 }, data: null, parent: g });
    const { result } = renderHook(() => useContentBounds<RectPose>({
      scene: scene as never, boundsOf: () => ({ x: 50, y: 0, width: 10, height: 10 }), boundsOfPose: () => null,
      adapter: { getPose: (id) => scene.get(id as never)!.pose }, getView: () => ({ x: 100, y: 0, scale: { x: 1, y: 1 } }),
      gestureSource: undefined, previewPoseExtra: undefined,
    }));
    expect(result.current()).toEqual({ x: 40, y: -10, width: 20, height: 20 });
  });

  it('asks what paints a node whether it paints anything, and takes it to where that cannot be asked', () => {
    const view = (): View => ({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    const asked = (drawOne: unknown, inWorker = false) => paintsOwnIn({ drawOne } as never, inWorker, view)?.({} as never, {});
    expect(asked(defaultDrawOne)).toBeUndefined();
    expect(asked(defaultDrawOne, true)).toBe(true);
    expect(asked(() => [])).toBe(false);
    expect(asked(() => [{ kind: 'group', children: [] }])).toBe(true);
    expect(paintsOwnIn({ layer: {} } as never, false, view)?.({} as never, {})).toBe(true);
  });

  it('boxes the content again when a pose override moves a node, which leaves the version alone', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: null });
    const { result } = renderHook(() => useContentBounds<RectPose>({
      scene: scene as never, boundsOf: (n) => effectivePose(scene, scene.get(n as never)!), boundsOfPose: () => null,
      adapter: { getPose: (n) => effectivePose(scene, scene.get(n as never)!) },
      gestureSource: undefined, previewPoseExtra: undefined,
    }));
    expect(result.current()?.x).toBe(0);
    scene.overrides.set(id, { pose: { x: 5000, y: 0, width: 10, height: 10 } });
    scene.overrides.commit();
    expect(result.current()?.x).toBe(5000);
  });
  it('boxes the content again when the camera it is boxed under moves', () => {
    const scene = createScene<null, 'main' | 'far', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'far', parallax: { pan: 0.5 } }] });
    scene.add({ kind: 'mark', layer: 'far', pose: { x: 0, y: 0, width: 10, height: 10 }, data: null });
    let view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const { result } = renderHook(() => useContentBounds<RectPose>({
      scene: scene as never, boundsOf: () => ({ x: view.x / 2, y: 0, width: 10 * view.scale.x, height: 10 }), boundsOfPose: () => null,
      adapter: { getPose: (id) => scene.get(id as never)!.pose }, getView: () => view,
      gestureSource: undefined, previewPoseExtra: undefined,
    }));
    expect(result.current()).toEqual({ x: 0, y: 0, width: 10, height: 10 });
    view = { x: 100, y: 0, scale: { x: 2, y: 2 } };
    expect(result.current()).toEqual({ x: 50, y: 0, width: 20, height: 10 });
  });

  it('reads a custom painter again after a plain pan', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    const group = scene.add({ kind: 'group', layer: 'main', pose, data: null, clipFromPose: () => ({ kind: 'rect', ...pose }) });
    scene.add({ kind: 'mark', layer: 'main', pose, data: null, parent: group, hidden: true });
    const node = scene.get(group)!;
    let view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const getView = () => view;
    const paintsOwn = paintsOwnIn({ drawOne: (_n, _p, v) => v.x === 0 ? [{ kind: 'group', children: [] }] : [] }, false, getView);
    const { result } = renderHook(() => useContentBounds<RectPose>({
      scene: scene as never, boundsOf: () => pose, boundsOfPose: () => null,
      ownBoundsOf: (_id, _clips, paints) => paints?.(node, pose) ? pose : null,
      adapter: { getPose: () => pose }, paintsOwn, getView,
      gestureSource: undefined, previewPoseExtra: undefined,
    }));
    expect(result.current()).toEqual(pose);
    view = { ...view, x: 100 };
    expect(result.current()).toBeNull();
  });

  it('keeps the box across a pan with no parallax layer to move it', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: null });
    let view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    let boxed = 0;
    const { result } = renderHook(() => useContentBounds<RectPose>({
      scene: scene as never, boundsOf: () => { boxed++; return { x: 0, y: 0, width: 10, height: 10 }; }, boundsOfPose: () => null,
      adapter: { getPose: (id) => scene.get(id as never)!.pose }, getView: () => view,
      gestureSource: undefined, previewPoseExtra: undefined,
    }));
    result.current();
    view = { x: 500, y: 20, scale: { x: 1, y: 1 } };
    result.current();
    expect(boxed).toBe(1);
  });
});

it('fits a default label when its font becomes available', async () => {
  const scene = createScene<{ label: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const pose = { x: 0, y: 0, width: 5, height: 5 };
  scene.add({ kind: 'mark', layer: 'main', pose, data: { label: 'A wide label' } });
  const { result } = renderHook(() => useContentBounds({
    scene: scene as never, boundsOf: () => pose, boundsOfPose: () => null,
    adapter: { getPose: () => pose }, gestureSource: undefined, previewPoseExtra: undefined,
  }));
  expect(result.current()).toEqual(pose);
  registerFontOutlines('sans-serif', {}, new ArrayBuffer(4), {
    parser: () => ({ unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => '' }),
  });
  try {
    await loadFontOutlines('sans-serif');
    expect(result.current()!.width).toBeGreaterThan(pose.width);
  } finally {
    unregisterFontOutlines('sans-serif');
  }
});
