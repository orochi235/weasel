import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import type { RectPose, Scene } from 'core/scene/types';
import { inkBoxes } from './inkBoxes';

describe('inkBoxes', () => {
  it('measures pixel strokes at the scale of each node’s plane', () => {
    const scene = createScene<unknown, 'main' | 'far', RectPose>({
      systemLayers: [{ id: 'main' }, { id: 'far', parallax: { pan: 1, zoom: 0 } }],
    });
    const pose = { x: 0, y: 0, width: 100, height: 100 };
    const data = { shape: 'rect', stroke: { width: { px: 8 }, paint: { color: '#f00' } } };
    const main = scene.add({ kind: 'mark', layer: 'main', pose, data });
    const far = scene.add({ kind: 'mark', layer: 'far', pose, data });
    const view = { get: () => ({ x: 0, y: 0, scale: { x: 2, y: 2 } }), set: () => {} };
    const boxes = inkBoxes({ scene, view } as unknown as Parameters<typeof inkBoxes>[0]);
    expect(boxes.aabb(main, pose)).toEqual({ x: -2, y: -2, width: 104, height: 104 });
    expect(boxes.aabb(far, pose)).toEqual({ x: -4, y: -4, width: 108, height: 108 });
  });

  it('boxes a group around where the document holds its members, not where an override shows them', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
    const m = scene.add({ kind: 'mark', layer: 'main', parent: g, data: { shape: 'rect' }, pose: { x: 10, y: 20, width: 30, height: 40 } });
    const groupBox = () => inkBoxes({ scene: scene as unknown as Scene<unknown, string, unknown> } as Parameters<typeof inkBoxes>[0])
      .aabb(g, scene.get(g)!.pose);
    const held = groupBox();
    scene.overrides.set(m, { pose: { x: 500, y: 500, width: 30, height: 40 } });
    expect(groupBox()).toEqual(held);
  });
});
