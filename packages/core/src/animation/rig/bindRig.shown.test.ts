/** What a rig releases and bakes is what its last frame shows, and no more. */
import { describe, expect, it } from 'vitest';
import { IDENTITY_JOINT, type Skeleton } from '@weasel-js/animator';
import { createScene } from '../../core/scene/scene';
import type { RectPose } from '../../core/scene/types';
import { bindRig } from './bindRig';

const ROOT: Skeleton = { joints: [{ name: 'root', parent: null, bind: IDENTITY_JOINT }] };
const BOX: RectPose = { x: 0, y: 0, width: 100, height: 100 };
const FLAT: RectPose = { ...BOX, transform: [0, 0, 0, 1] };
const MOVED = { root: { x: 5 } };

function setup() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const box = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: {} });
  const child = scene.add({ kind: 'mark', layer: 'main', parent: box, pose: { x: 10, y: 10, width: 10, height: 10 }, data: {} });
  const free = scene.add({ kind: 'mark', layer: 'main', pose: { x: 40, y: 40, width: 10, height: 10 }, data: {} });
  return { scene, box, child, free };
}

describe('what a rig shows', () => {
  it('lets go of a node whose container is flattened, and bakes the rest without it', () => {
    const { scene, box, child, free } = setup();
    const rig = bindRig({ scene, skeleton: ROOT, bindings: { root: [child, free] } });
    rig.pose(MOVED);
    scene.setPose(box, FLAT);
    rig.pose({ root: { x: 7 } });
    expect(scene.overrides.has(child)).toBe(false);
    rig.bake();
    expect(scene.get(child)!.pose.x).toBe(10);
    expect(scene.get(free)!.pose.x).toBe(47);
    scene.setPose(box, BOX);
    rig.pose(MOVED);
    expect(scene.overrides.read(child)?.pose?.x).toBe(15);
  });

  it('leaves nothing up when an `apply` throws partway through its first frame', () => {
    const { scene, child, free } = setup();
    const rig = bindRig({
      scene, skeleton: ROOT, bindings: { root: [free, child] },
      apply: (_world, { node, rest }) => {
        if (node === child) throw new Error('no');
        return rest;
      },
    });
    expect(() => rig.pose(MOVED)).toThrow('no');
    rig.release();
    expect(scene.overrides.ids()).toEqual([]);
  });

  it('does not bake a node an undo restored until a frame shows it again', () => {
    const { scene, free } = setup();
    const rig = bindRig({ scene, skeleton: ROOT, bindings: { root: free } });
    rig.pose(MOVED);
    scene.remove(free);
    scene.undo();
    rig.bake();
    expect(scene.get(free)!.pose.x).toBe(40);
    rig.pose(MOVED);
    expect(scene.overrides.read(free)?.pose?.x).toBe(45);
  });
});
