/** A node riding a mirrored joint is drawn where the reflection takes each of its corners. */
import { describe, expect, it } from 'vitest';
import { IDENTITY_JOINT, type Skeleton } from '@weasel-js/animator';
import { mat3, poseFrameOf, transformPoint, type GlMat3 } from '@weasel-js/geom';
import { createScene } from '../../core/scene/scene';
import { effectivePose } from '../../core/scene/posing/effectivePose';
import type { RectPose } from '../../core/scene/types';
import { bindRig } from './bindRig';

const ROOT: Skeleton = { joints: [{ name: 'root', parent: null, bind: IDENTITY_JOINT }] };
const corners = (p: RectPose): [number, number][] => {
  const frame = poseFrameOf(p);
  return [[p.x, p.y], [p.x + p.width, p.y], [p.x + p.width, p.y + p.height], [p.x, p.y + p.height]]
    .map(([x, y]) => (frame ? transformPoint(frame, x!, y!) : [x!, y!]));
};
const near = (got: [number, number][], want: [number, number][]) =>
  got.flat().forEach((v, i) => expect(v).toBeCloseTo(want.flat()[i]!, 6));

const BOX: RectPose = { x: 10, y: 20, width: 40, height: 10 };
/** Across x = 0, turned a little and moved. */
const TILTED = mat3.multiply(mat3.fromAffine([Math.cos(0.4), Math.sin(0.4), -Math.sin(0.4), Math.cos(0.4), 7, 3]), mat3.fromAffine([-1, 0, 0, 1, 0, 0]));

describe.each<[string, RectPose]>([
  ['upright', BOX],
  ['turned', { ...BOX, rotation: 0.7 }],
  ['turned and skewed', { ...BOX, rotation: 0.7, transform: [1, 0.2, 0.3, 1.1] }],
  ['already mirrored', { ...BOX, transform: [1, 0, 0, -1] }],
])('a node %s', (_what, pose) => {
  it.each<[string, GlMat3]>([
    ['the vertical axis', mat3.fromAffine([-1, 0, 0, 1, 0, 0])],
    ['a tilted line', TILTED],
  ])('is mirrored across %s with its rig, and baked so', (_line, root) => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose, data: {} });
    const rig = bindRig({ scene, skeleton: ROOT, bindings: { root: id } });
    rig.place(root);
    const want = corners(pose).map(([x, y]) => mat3.transformPoint(root, x, y));
    near(corners(effectivePose(scene, scene.get(id)!)), want);
    rig.bake();
    near(corners(scene.get(id)!.pose), want);
  });
});
