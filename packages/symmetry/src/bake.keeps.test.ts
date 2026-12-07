import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
import { bakeSymmetry } from './bake';
import { createSymmetry } from './controller';
import { symmetryRegistry } from './group';
import { VERTICAL_AXIS } from './kinds';

function setup() {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
  const sym = createSymmetry(scene as never);
  const group = sym.create({ center: { x: 0, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
  scene.add({
    kind: 'mark', layer: 'main', parent: group, id: asNodeId('sq'),
    pose: { x: 20, y: 10, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
  });
  return { scene, group };
}

describe('bakeSymmetry, beside nodes that derive from the group', () => {
  it('keeps a node outside the group that derives from it, pointed at the replacement', () => {
    const { scene, group } = setup();
    const note = scene.add({
      kind: 'mark', layer: 'main', id: asNodeId('note'), pose: { x: 0, y: 0, width: 5, height: 5 }, data: {},
      dependsOn: [group], derivePose: ((n: { pose: RectPose }) => n.pose) as never,
    });
    const baked = bakeSymmetry(scene as never, group)!.group;
    expect(scene.get(note)?.dependsOn).toEqual([baked]);
  });
});
