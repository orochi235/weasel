import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/posing/composePose';
import { createPlaneCrossings, layerPlanes, planeKey } from './planeCrossings';
import { createReachTree } from './reachTree';
import type { ReachSource } from './reachTypes';
import { createLayerTags, sceneReachSource } from './sceneVisibility';
import { createSceneTileSources, withCrossings } from './tileDamage';
import { defaultPaintBounds } from '../nodeDraw/defaultDrawOne';

const fill = { fill: { paint: { kind: 'solid' as const, color: 'red' } } };

describe('a layer\'s plane', () => {
  it('is the camera\'s for a layer that follows it exactly, configured or not', () => {
    expect(planeKey(undefined)).toBe('');
    expect(planeKey({ pan: 1 })).toBe('');
    expect(planeKey({ pan: { x: 1, y: 1 }, zoom: 1, anchor: { x: 40, y: -7 } })).toBe('');
    expect(layerPlanes([{ id: 'a' }, { id: 'b', parallax: { pan: 1 } }])).toBeNull();
  });

  it('reads an anchor only on an axis whose pan is not 1', () => {
    expect(planeKey({ pan: { x: 1, y: 0.5 }, anchor: { x: 9, y: 3 } })).toBe(planeKey({ pan: { x: 1, y: 0.5 }, anchor: { x: 0, y: 3 } }));
    expect(planeKey({ pan: 0.5, anchor: { x: 9, y: 0 } })).not.toBe(planeKey({ pan: 0.5 }));
    expect(planeKey({ pan: 0.5 })).not.toBe('');
    expect(planeKey({ pan: 1, zoom: 2 })).not.toBe('');
  });

  it('keeps a child clipped by a camera-locked container tiled when its layer is locked to the camera explicitly', () => {
    // A third layer on a real plane keeps the plane map in play.
    const scene = createScene<typeof fill, 'clip' | 'kid' | 'sky', RectPose>({
      systemLayers: [{ id: 'clip' }, { id: 'kid', parallax: { pan: 1 } }, { id: 'sky', parallax: { pan: 0.5 } }],
    });
    const g = scene.add({
      kind: 'group', layer: 'clip', pose: { x: 0, y: 0, width: 50, height: 50 }, data: fill,
      clipFromPose: () => ({ kind: 'rect', x: 0, y: 0, width: 50, height: 50 }),
    } as never);
    const kid = scene.add({ kind: 'mark', layer: 'kid', parent: g, pose: { x: 10, y: 10, width: 10, height: 10 }, data: fill } as never);
    const sources = createSceneTileSources(scene, defaultPaintBounds as never);
    expect(sources('kid').crossesPlanes!()).toBe(false);
    scene.setLayer(kid, 'sky');
    expect(sources('sky').crossesPlanes!()).toBe(true);
  });
});

describe('the crossing set', () => {
  type L = 'sky' | 'kid';
  function clipped() {
    const scene = createScene<typeof fill, L, RectPose>({ systemLayers: [{ id: 'sky', parallax: { pan: 0.5 } }, { id: 'kid' }] });
    const g = scene.add({
      kind: 'group', layer: 'sky', pose: { x: 0, y: 0, width: 50, height: 50 }, data: fill,
      clipFromPose: () => ({ kind: 'rect', x: 0, y: 0, width: 50, height: 50 }),
    } as never);
    const kid = (id: string) => scene.add({ id, kind: 'mark', layer: 'kid', parent: g, pose: { x: 10, y: 10, width: 10, height: 10 }, data: fill } as never);
    return { scene, g, kid };
  }

  it('rechecks untouched descendants when conditional copies change', () => {
    const scene = createScene<typeof fill, L, RectPose>({
      systemLayers: [{ id: 'sky', parallax: { pan: 0.5 } }, { id: 'kid' }],
    });
    const pose = { x: 0, y: 0, width: 50, height: 50 };
    const g = scene.add({
      kind: 'group', layer: 'sky', pose, data: fill,
      copiesFromPose: (drawn, node) => drawn.y > 0 || (node.children?.length ?? 0) > 1 ? [[1, 0, 0, 1, 100, 0]] : [],
      clipFromPose: () => null,
    });
    scene.add({ kind: 'mark', layer: 'kid', parent: g, pose, data: fill });
    const source = createSceneTileSources(scene, defaultPaintBounds as never)('kid');
    expect(source.crossesPlanes!()).toBe(false);
    scene.setPose(g, { ...pose, y: 10 });
    expect(source.crossesPlanes!()).toBe(true);
    scene.setPose(g, pose);
    expect(source.crossesPlanes!()).toBe(false);
    const other = scene.add({ kind: 'mark', layer: 'sky', parent: g, pose, data: fill });
    expect(source.crossesPlanes!()).toBe(true);
    scene.remove(other);
    expect(source.crossesPlanes!()).toBe(false);
  });

  it('forgets a deleted crossing even when a live crossing on its layer is found first', () => {
    const { scene, kid } = clipped();
    const crossings = createPlaneCrossings(scene);
    const tree = createReachTree(crossingSource(scene, crossings));
    kid('keep');
    tree.ensure();
    for (let i = 0; i < 20; i++) {
      const id = kid(`k${i}`);
      tree.ensure();
      expect(crossings.on('kid')).toBe(true);
      scene.remove(id);
      tree.ensure();
    }
    expect(crossings.size()).toBe(1);
  });

  it('forgets deleted crossings after the last plane goes', () => {
    const { scene, kid } = clipped();
    const crossings = createPlaneCrossings(scene);
    const tree = createReachTree(crossingSource(scene, crossings));
    const ids = Array.from({ length: 10 }, (_, i) => kid(`k${i}`));
    tree.ensure();
    expect(crossings.size()).toBe(10);
    scene.setLayerParallax('sky', undefined);
    tree.ensure();
    for (const id of ids) scene.remove(id);
    tree.ensure();
    expect(crossings.size()).toBe(0);
    expect(crossings.on('kid')).toBe(false);
  });
});

/** The scene's paint boxes, wired to `crossings` as the tile sources wire them. */
function crossingSource(scene: Parameters<typeof createPlaneCrossings>[0], crossings: ReturnType<typeof createPlaneCrossings>): ReachSource {
  const octaves = new Map(scene.layers.map((l) => [l.id, { x: 0, y: 0, scale: { x: 1, y: 1 } }]));
  return withCrossings(sceneReachSource(scene as never, defaultPaintBounds as never, undefined, octaves, createLayerTags(scene.layers)), crossings);
}
