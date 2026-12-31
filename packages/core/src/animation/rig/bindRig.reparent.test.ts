/** Bound nodes moved into one another while the rig stands. */
import { expect, it } from 'vitest';
import { createScene } from '../../core/scene/scene';
import type { RectPose } from '../../core/scene/types';
import { effectivePose } from '../../core/scene/posing/effectivePose';
import { scenePoseAdapter } from '../../core/scene/store/scenePoseAdapter';
import { composeWorldPose } from '../../core/scene/posing/composePose';
import { bindRig } from './bindRig';

it('places a node by where its bound parent now is, though it was bound ahead of that parent', () => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const add = (kind: 'mark' | 'group', x: number) =>
    scene.add({ kind, layer: 'main', pose: { x, y: 0, width: 10, height: 10 }, data: {} } as never);
  const child = add('mark', 50);
  const parent = add('group', 0);
  const bind = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
  const rig = bindRig({
    scene,
    skeleton: { joints: [{ name: 'c', parent: null, bind }, { name: 'p', parent: null, bind }] },
    bindings: { c: child, p: parent },
  });
  scene.move(child, parent);
  const reads = { ...scenePoseAdapter(scene as never), getPose: (id: string) => effectivePose(scene, scene.get(id as never)!) };
  const worldX = (id: string) => (composeWorldPose(reads as never, id, scene.composition.compose as never) as RectPose).x;
  for (const x of [100, 200]) {
    rig.pose({ p: { x }, c: { x: 7 } });
    expect(worldX(parent)).toBeCloseTo(x, 6);
    expect(worldX(child)).toBeCloseTo(57, 6);
  }
});
