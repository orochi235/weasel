import { describe, expect, it } from 'vitest';
import { boxesMeet, createPlaneScheme, TilePyramid, type PlaneTileKey, type PlaneTileView } from '@weasel-js/tiles';
import { asNodeId, type Node } from 'core/scene/types';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/posing/composePose';
import { defaultPaintBounds } from '../nodeDraw/defaultDrawOne';
import type { PaintBoundsFn } from '../nodeDraw/paintCull';
import { createColorOverrideRegistry } from '@weasel-js/animator';
import { createSceneTileSources } from './tileDamage';

const fill = { fill: { paint: { kind: 'solid' as const, color: 'red' } } };

describe('a tiled scene layer\'s damage', () => {
  it('stales exactly the held tiles a moved node\'s old and new boxes meet, at every level', () => {
    const scene = createScene<typeof fill, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 20, height: 20 }, data: fill });
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 600, y: 600, width: 20, height: 20 }, data: fill });
    const src = createSceneTileSources(scene, defaultPaintBounds as never)('main');
    expect(src.damage.since()).toEqual([]);
    expect(Array.from(src.bounds() as ArrayLike<number>)).toEqual([10, 10, 620, 620]);

    const scheme = createPlaneScheme(64);
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, object>({ scheme, bytesOf: () => 1, release: () => {}, floor: () => [] });
    const held: PlaneTileKey[] = [];
    for (const z of [-2, -1, 0, 1, 2]) for (const k of scheme.keysMeeting([0, 0, 1000, 1000], z)) {
      pyramid.cache.put(k, {}, 0, 0);
      held.push(k);
    }

    scene.setPose(a, { x: 300, y: 40, width: 20, height: 20 });
    const boxes = src.damage.since();
    expect(boxes).not.toBe('all');
    expect(boxes).toHaveLength(2);
    for (const box of boxes as Float64Array[]) pyramid.dirty(box);

    const meets = (k: PlaneTileKey, b: ArrayLike<number>) => {
      const pad = 1 / scheme.texelsPerUnit(k);
      return boxesMeet([b[0]! - pad, b[1]! - pad, b[2]! + pad, b[3]! + pad], scheme.boundsOf(k), 2);
    };
    for (const k of held) {
      const want = meets(k, [10, 10, 30, 30]) || meets(k, [300, 40, 320, 60]);
      expect(pyramid.cache.get(scheme.idOf(k))!.stale, scheme.idOf(k)).toBe(want);
    }
  });

  it('says how far a stroke sized in screen pixels reaches past each box, and nothing for a fill', () => {
    const stroked = { ...fill, stroke: { paint: { kind: 'solid' as const, color: 'blue' }, width: { px: 8 } } };
    const scene = createScene<typeof stroked | typeof fill, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 20, height: 20 }, data: stroked });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 100, y: 0, width: 20, height: 20 }, data: fill });
    const { damage } = createSceneTileSources(scene, defaultPaintBounds as never)('main');
    expect(damage.since()).toEqual([]);
    scene.setPose(a, { x: 0, y: 40, width: 20, height: 20 });
    const strokedBoxes = damage.since() as Float64Array[];
    expect(strokedBoxes).toHaveLength(2);
    for (const box of strokedBoxes) expect(damage.reachPx!(box)).toBeGreaterThanOrEqual(4);
    scene.setPose(b, { x: 100, y: 40, width: 20, height: 20 });
    for (const box of damage.since() as Float64Array[]) expect(damage.reachPx!(box)).toBe(0);
  });

  it('stales the old layer where a node moved to another layer was, and the new layer where it is', () => {
    const scene = createScene<typeof fill, 'back' | 'front', RectPose>({ systemLayers: [{ id: 'back' }, { id: 'front' }] });
    const a = scene.add({ kind: 'mark', layer: 'back', pose: { x: 10, y: 10, width: 20, height: 20 }, data: fill });
    const sources = createSceneTileSources(scene, defaultPaintBounds as never);
    const back = sources('back');
    const front = sources('front');
    expect(back.damage.since()).toEqual([]);
    expect(front.damage.since()).toEqual([]);

    scene.setLayer(a, 'front');
    const boxes = (since: () => readonly ArrayLike<number>[] | 'all') => (since() as readonly ArrayLike<number>[]).map((b) => Array.from(b));
    expect(boxes(back.damage.since)).toEqual([[10, 10, 30, 30]]);
    expect(boxes(front.damage.since)).toContainEqual([10, 10, 30, 30]);
  });

  it('holds a bounded queue for a layer that stops reading its damage', () => {
    const scene = createScene<typeof fill, 'back' | 'front', RectPose>({ systemLayers: [{ id: 'back' }, { id: 'front' }] });
    const a = scene.add({ kind: 'mark', layer: 'back', pose: { x: 0, y: 0, width: 10, height: 10 }, data: fill });
    const sources = createSceneTileSources(scene, defaultPaintBounds as never);
    const idle = sources('back');
    const reader = sources('front');
    expect(idle.damage.since()).toEqual([]);
    for (let i = 1; i <= 2000; i++) {
      scene.setPose(a, { x: i, y: 0, width: 10, height: 10 });
      reader.damage.since();
    }
    expect(idle.damage.since()).toBe('all');
    expect(idle.damage.since()).toEqual([]);
  });

  it('answers the same source each time a layer is asked for, so no queue is left undrained', () => {
    const scene = createScene<typeof fill, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: fill });
    const sources = createSceneTileSources(scene, defaultPaintBounds as never);
    const first = sources('main');
    expect(first.damage.since()).toEqual([]);
    const again = sources('main');
    expect(again).toBe(first);
    scene.setPose(a, { x: 5, y: 0, width: 10, height: 10 });
    expect((again.damage.since() as ArrayLike<number>[]).length).toBeGreaterThan(0);
    expect(first.damage.since()).toEqual([]);
  });

  it('stales a node whose color is a function of time on every read, until the function is cleared', () => {
    const scene = createScene<typeof fill, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 20, height: 20 }, data: fill });
    const colorOverrides = createColorOverrideRegistry();
    const src = createSceneTileSources(scene, defaultPaintBounds as never, undefined, () => ({ colorOverrides }))('main');
    expect(src.damage.since()).toEqual([]);
    colorOverrides.set(a, 'fill', (base, t) => base.map((v) => v * (t % 2)));
    const at = (boxes: ReturnType<typeof src.damage.since>) => (boxes === 'all' ? 'all' : boxes.map((b) => Array.from(b)));
    expect(at(src.damage.since())).toContainEqual([10, 10, 30, 30]);
    // No version moved, but the next frame resolves the color at a new time.
    expect(at(src.damage.since())).toContainEqual([10, 10, 30, 30]);
    expect(at(src.damage.since())).toContainEqual([10, 10, 30, 30]);
    colorOverrides.clear(a, 'fill');
    expect(at(src.damage.since())).toContainEqual([10, 10, 30, 30]);
    expect(src.damage.since()).toEqual([]);
  });

  it('tracks timed overrides installed before the node is inserted', () => {
    const scene = createScene<typeof fill, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const colorOverrides = createColorOverrideRegistry();
    const { damage } = createSceneTileSources(scene, defaultPaintBounds as never, undefined, () => ({ colorOverrides }))('main');
    colorOverrides.set('later', 'fill', (base) => [...base]);
    expect(damage.since()).toEqual([]);
    scene.add({ id: asNodeId('later'), kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 20, height: 20 }, data: fill });
    expect(damage.since()).not.toEqual([]);
    expect(damage.since()).not.toEqual([]);
    colorOverrides.clear('later', 'fill');
    expect(damage.since()).not.toEqual([]);
    expect(damage.since()).toEqual([]);
  });

  it('measures pixel damage beyond a fixed extension that covers it at the reference scale', () => {
    const scene = createScene<typeof fill, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 20, height: 20 }, data: fill });
    const bounds: PaintBoundsFn<Node<typeof fill, 'main', RectPose>, RectPose> = (_node, pose, view) => {
      const margin = Math.max(150, 8 / view.scale.x);
      return { ...pose, width: pose.width + margin };
    };
    bounds.boundsShrinkWithZoom = true;
    const { damage } = createSceneTileSources(scene, bounds)('main');
    damage.since();
    scene.setPose(id, { x: 0, y: 20, width: 20, height: 20 });
    const boxes = damage.since();
    expect(boxes).not.toBe('all');
    for (const box of boxes as Float64Array[]) expect(box[2]! + 64 * damage.reachPx!(box)).toBeGreaterThanOrEqual(532);
  });

  it('stales every tile for bounds that read the scale without declaring that they shrink with zoom', () => {
    const scene = createScene<typeof fill, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 20, height: 20 }, data: fill });
    const { damage } = createSceneTileSources(scene, (_node, pose, view) => ({ ...pose, width: pose.width * view.scale.x }))('main');
    damage.since();
    scene.setPose(id, { x: 0, y: 20, width: 20, height: 20 });
    expect(damage.since()).toBe('all');
  });

  it('grows a screen-sized stroke\'s reach by how far a copy magnifies it, nested copies multiplied', () => {
    const stroke = (color: string) => ({ ...fill, stroke: { paint: { kind: 'solid' as const, color }, width: { px: 8 } } });
    for (const [scales, factor] of [[[8], 8], [[4, 2], 8]] as const) {
      const scene = createScene<ReturnType<typeof stroke>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
      let parent: string | undefined;
      for (const k of scales) {
        parent = scene.add({
          kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {},
          copiesFromPose: () => [[k, 0, 0, k, 0, 0]], ...(parent ? { parent } : {}),
        } as never);
      }
      const a = scene.add({ kind: 'mark', layer: 'main', parent, pose: { x: 10, y: 10, width: 20, height: 20 }, data: stroke('blue') } as never);
      const { damage } = createSceneTileSources(scene, defaultPaintBounds as never)('main');
      expect(damage.since()).toEqual([]);
      scene.update(a, { data: stroke('red') });
      const boxes = damage.since() as Float64Array[];
      const width = (b: Float64Array) => b[2]! - b[0]!;
      const own = boxes.reduce((m, b) => (width(b) < width(m) ? b : m));
      const magnified = boxes.reduce((m, b) => (width(b) > width(m) ? b : m));
      expect(damage.reachPx!(own)).toBeGreaterThan(0);
      expect(damage.reachPx!(magnified)).toBeCloseTo(damage.reachPx!(own) * factor, 6);
    }
  });
});

it('retires a removed tile source and gives a restored layer a new queue', () => {
  const scene = createScene<typeof fill, 'main' | 'extra', RectPose>({ systemLayers: [{ id: 'main' }] });
  const layer = { id: 'extra' as const, name: 'Extra' };
  scene.addLayer(layer);
  const sources = createSceneTileSources(scene, defaultPaintBounds as never);
  const original = sources('extra');
  expect(original.damage.since()).toEqual([]);
  scene.removeLayer('extra');
  expect(original.damage.since()).toBe('all');
  scene.addLayer(layer);
  const restored = sources('extra');
  expect(restored).not.toBe(original);
  restored.damage.since();
  scene.add({ kind: 'mark', layer: 'extra', pose: { x: 0, y: 0, width: 20, height: 20 }, data: fill });
  expect(restored.damage.since()).not.toEqual([]);
  expect(original.damage.since()).toBe('all');
});
