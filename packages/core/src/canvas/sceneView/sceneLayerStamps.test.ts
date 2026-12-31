import { describe, expect, it } from 'vitest';
import { getImageBitmap, imageLoadsSettled, imageStatus, loadImageBitmap, releaseImage } from '@weasel-js/renderer';
import { __setImageLoaderForTests } from '@weasel-js/renderer/test-seams';
import { createColorOverrideRegistry } from '@weasel-js/animator';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/posing/composePose';
import { depsUnchanged } from 'core/layers/render';
import { buildSceneLayers } from '../sceneSlot/buildSceneLayer';
import { nodeShapesOf } from '../shapeTrait/NodeShape';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { createSceneLayerStamps } from './sceneLayerStamps';
import { wireSceneSlotToScene } from '../sceneSlot/sceneSlotWiring';

/** Whether two stamps would keep a layer's commands, compared as `deps` are. */
const same = (a: readonly unknown[], b: readonly unknown[]) => depsUnchanged(a, b);

const fill = { fill: { paint: { kind: 'solid' as const, color: 'red' } } };
const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

const twoLayers = () => {
  const scene = createScene<typeof fill, 'back' | 'front', RectPose>({ systemLayers: [{ id: 'back' }, { id: 'front' }] });
  const back = scene.add({ kind: 'mark', layer: 'back', pose: box(0), data: fill });
  const front = scene.add({ kind: 'mark', layer: 'front', pose: box(20), data: fill });
  return { scene, back, front };
};

describe("a cached scene layer's stamp", () => {
  it('moves a kept layer stamp when a painter registers after the first frame', () => {
    const { scene } = twoLayers();
    const stampOf = createSceneLayerStamps(scene);
    const first = stampOf('front');
    const release = nodeShapesOf(scene).register({ id: 'late-test', matches: () => true, paint: () => [] });
    try {
      expect(same(stampOf('front'), first)).toBe(false);
    } finally {
      release();
    }
  });

  it.each([false, true])('moves the first frame stamp when an image settles (failed: %s)', async (failed) => {
    const src = `stamp-test-${failed}.png`;
    __setImageLoaderForTests(async () => {
      if (failed) throw new Error('image failed');
      return { width: 4, height: 4, close() {} } as ImageBitmap;
    });
    try {
      const { scene } = twoLayers();
      const stampOf = createSceneLayerStamps(scene);
      const first = stampOf('front');
      expect(getImageBitmap(src)).toBeUndefined();
      await imageLoadsSettled([src]);
      expect(imageStatus(src)).toBe(failed ? 'error' : 'ready');
      expect(same(stampOf('front'), first)).toBe(false);
    } finally {
      releaseImage(src);
      __setImageLoaderForTests(loadImageBitmap);
    }
  });

  it('holds while nothing changes, and moves only for the layer an edit reaches', () => {
    const { scene, front } = twoLayers();
    const stampOf = createSceneLayerStamps(scene);
    const back = stampOf('back'), was = stampOf('front');
    expect(same(stampOf('back'), back)).toBe(true);
    scene.untracked(() => scene.update(front, { data: { fill: { paint: { kind: 'solid', color: 'blue' } } } }));
    expect(same(stampOf('back'), back)).toBe(true);
    expect(same(stampOf('front'), was)).toBe(false);
  });

  it('moves both layers for a node that leaves one for the other, and the old one for a node removed', () => {
    const { scene, back } = twoLayers();
    const stampOf = createSceneLayerStamps(scene);
    const a = stampOf('back'), b = stampOf('front');
    scene.setLayer(back, 'front');
    const a2 = stampOf('back'), b2 = stampOf('front');
    expect(same(a2, a)).toBe(false);
    expect(same(b2, b)).toBe(false);
    scene.remove(back);
    expect(same(stampOf('front'), b2)).toBe(false);
  });

  it('never holds for a layer with a node under animated paint', () => {
    const { scene, front } = twoLayers();
    const colorOverrides = createColorOverrideRegistry();
    const stampOf = createSceneLayerStamps(scene, { colorOverrides });
    const back = stampOf('back');
    colorOverrides.set(front, 'fill', [1, 0, 0, 1]);
    expect(same(stampOf('back'), back)).toBe(false);
    const held = stampOf('back');
    expect(same(stampOf('back'), held)).toBe(true);
    expect(same(stampOf('front'), stampOf('front'))).toBe(false);
  });
});

describe("a scene slot's cache option", () => {
  it("keys a scene canvas's layers by the scene's stamps only when the slot asks", () => {
    const { scene } = twoLayers();
    expect(wireSceneSlotToScene({ drawOne: () => [], cache: true }, scene).stampOf).toBeTypeOf('function');
    expect(wireSceneSlotToScene({ drawOne: () => [] }, scene).stampOf).toBeUndefined();
  });

  it('keeps a layer through a pan until the scene has a parallax layer, whose planes the commands are placed by', () => {
    const { scene } = twoLayers();
    const slot = wireSceneSlotToScene({ drawOne: () => [], cache: true }, scene);
    const layers = buildSceneLayers(slot as never, sceneToAdapter(scene) as never, undefined, () => null).map((l) => l.layer);
    const deps = (x: number) => layers.map((l) => l.deps!(undefined, { x, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 }));
    const kept = () => { const a = deps(0), b = deps(40); return a.map((d, i) => same(d, b[i]!)); };
    expect(kept()).toEqual([true, true]);
    scene.setLayerParallax('back', { pan: 0.5 });
    expect(kept()).toEqual([false, false]);
  });
});
