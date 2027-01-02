import { describe, expect, it } from 'vitest';
import { translate } from '@weasel-js/geom';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/posing/composePose';
import { copiesWithin } from './copiesAbove';

const BOX: RectPose = { x: 0, y: 0, width: 0, height: 0 };

describe('copiesWithin', () => {
  it('returns separate copy levels, outermost first', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const outer = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, copiesFromPose: () => [translate(100, 0)] });
    const plain = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, parent: outer });
    const inner = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, parent: plain, copiesFromPose: () => [translate(0, 10)] });
    expect(copiesWithin(scene, inner, (n) => n.pose)).toEqual([
      [translate(100, 0)], [translate(0, 10)],
    ]);
  });

  it('is empty when nothing above draws copies', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {} });
    expect(copiesWithin(scene, g, (n) => n.pose)).toEqual([]);
  });

  it('carries each copy out of the world of the layer it was made in', () => {
    const scene = createScene<unknown, 'main' | 'far', RectPose>({ systemLayers: [{ id: 'far' }, { id: 'main' }] });
    const outer = scene.add({ kind: 'group', layer: 'far', pose: BOX, data: {}, copiesFromPose: () => [translate(100, 0)] });
    const inner = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {}, parent: outer, copiesFromPose: () => [translate(0, 10)] });
    const plane = { scale: { x: 2, y: 2 }, offset: { x: 0, y: 0 } };
    expect(copiesWithin(scene, inner, (n) => n.pose, (layer) => layer === 'far' ? plane : null)).toEqual([
      [translate(50, 0)], [translate(0, 10)],
    ]);
  });
});
