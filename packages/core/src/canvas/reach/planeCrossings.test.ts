import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/composePose';
import { layerPlanes, planeKey } from './planeCrossings';
import { createSceneTileSources } from './tileDamage';
import { defaultPaintBounds } from '../defaultDrawOne';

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
      systemLayers: [{ id: 'sky', parallax: { pan: 0.5 } }, { id: 'clip' }, { id: 'kid', parallax: { pan: 1 } }],
    });
    const g = scene.add({
      kind: 'group', layer: 'clip', pose: { x: 0, y: 0, width: 50, height: 50 }, data: fill,
      clipFromPose: () => ({ kind: 'rect', x: 0, y: 0, width: 50, height: 50 }),
    } as never);
    scene.add({ kind: 'mark', layer: 'kid', parent: g, pose: { x: 10, y: 10, width: 10, height: 10 }, data: fill } as never);
    const src = createSceneTileSources(scene, defaultPaintBounds as never)('kid');
    expect(src.crossesPlanes!()).toBe(false);
    scene.setLayer(g, 'sky');
    expect(src.crossesPlanes!()).toBe(true);
  });
});
