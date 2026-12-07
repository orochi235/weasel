import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, RIGID_POSE_COMPOSITION, worldPoseOf, type NodeId, type RectPose } from '@weasel-js/core';
import { multiply, translate, type Affine } from '@weasel-js/geom';
import { bakeSymmetry } from './bake';
import { createSymmetry } from './controller';
import { editSymmetries, symmetryOf, symmetryRegistry } from './group';
import { guideHandles } from './guide';
import { symmetryHandleChange } from './handleDrag';
import { DEFAULT_SYMMETRY, mirrorAcross, type SymmetrySpec } from './kinds';

const THETA = 0.6;

function rig(symmetry: Partial<SymmetrySpec>, parent?: (scene: ReturnType<typeof sceneOf>) => NodeId) {
  const scene = sceneOf();
  const sym = createSymmetry(scene as never);
  const group = sym.create({ center: { x: 100, y: 50 }, symmetry, ...(parent ? { parent: parent(scene) } : {}) });
  const copies = (): Affine[] => {
    const node = scene.get(group)!;
    return node.kind === 'group' ? [...node.copiesFromPose!(worldPoseOf(scene as never, group, 'shown'), node as never) ?? []] : [];
  };
  const pose = (over: Partial<RectPose> & { rotation?: number; transform?: readonly number[] }) =>
    scene.setPose(group, { ...scene.get(group)!.pose, ...over } as RectPose);
  return { scene, sym, group, copies, pose };
}

function sceneOf() {
  return createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry, composition: RIGID_POSE_COMPOSITION });
}

const about = (c: { x: number; y: number }, m: readonly number[]): Affine =>
  multiply(translate(c.x, c.y), multiply([m[0]!, m[1]!, m[2]!, m[3]!, 0, 0], translate(-c.x, -c.y)));

function expectAffines(got: readonly Affine[], want: readonly Affine[]): void {
  expect(got).toHaveLength(want.length);
  got.forEach((m, i) => m.forEach((v, k) => expect(v).toBeCloseTo(want[i]![k]!, 9)));
}

describe('a symmetry group in a turned, mirrored or scaled frame', () => {
  it('turns its mirror axis with the group\'s own turn', () => {
    const { copies, pose } = rig({ kind: 'mirror', angle: Math.PI / 2 });
    pose({ rotation: THETA });
    expectAffines(copies(), [mirrorAcross({ x: 100, y: 50 }, Math.PI / 2 + THETA)]);
  });

  it('turns its mirror axis with a container\'s turn', () => {
    const { scene, group, copies } = rig({ kind: 'mirror', angle: Math.PI / 2 }, (scene) => scene.add({
      kind: 'group', layer: 'main', id: asNodeId('box'), pose: { x: 0, y: 0, width: 0, height: 0, rotation: THETA } as RectPose, data: {},
    }));
    const c = symmetryOf(scene as never, group)!.center;
    expectAffines(copies(), [mirrorAcross(c, Math.PI / 2 + THETA)]);
    expectAffines(editSymmetries(scene as never, group), [mirrorAcross(c, Math.PI / 2 + THETA)]);
  });

  it('mirrors its axis with a mirrored frame', () => {
    const { copies, pose } = rig({ kind: 'mirror', angle: 0.3 });
    pose({ transform: [-1, 0, 0, 1] });
    expectAffines(copies(), [mirrorAcross({ x: 100, y: 50 }, Math.PI - 0.3)]);
  });

  it('scales a repeat\'s spacing with a scaled frame', () => {
    const { copies, pose } = rig({ kind: 'repeat', angle: 0, spacing: 30, count: 3 });
    pose({ transform: [2, 0, 0, 2] });
    expectAffines(copies(), [translate(60, 0), translate(120, 0)]);
  });

  it('bakes the copy where the turned group drew it', () => {
    const { scene, group, copies, pose } = rig({ kind: 'mirror', angle: Math.PI / 2 });
    scene.add({ kind: 'mark', layer: 'main', parent: group, id: asNodeId('sq'), pose: { x: 20, y: 10, width: 10, height: 10 }, data: {} });
    pose({ rotation: THETA });
    const [m] = copies();
    const leaf = worldPoseOf(scene as never, asNodeId('sq'), 'document') as RectPose;
    const [cx, cy] = [leaf.x + 5, leaf.y + 5];
    const want = { x: m![0] * cx + m![2] * cy + m![4], y: m![1] * cx + m![3] * cy + m![5] };
    const baked = bakeSymmetry(scene as never, group)!.group;
    const copy = worldPoseOf(scene as never, scene.childrenOf(baked).at(-1)!, 'document') as RectPose;
    expect(copy.x + copy.width / 2).toBeCloseTo(want.x, 6);
    expect(copy.y + copy.height / 2).toBeCloseTo(want.y, 6);
  });
});

describe('the guide and its handles in a turned frame', () => {
  const quarter = [0, 1, -1, 0] as const;
  const C = { x: 50, y: 50 };
  const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

  it('puts the knob along the axis as the frame turns it', () => {
    const spec = { ...DEFAULT_SYMMETRY, kind: 'mirror' as const, angle: 0 };
    const knob = guideHandles(spec, C, VIEW, 64, 0, 0, quarter).find((h) => h.handle === 'angle')!;
    expect(knob.at.x).toBeCloseTo(50, 9);
    expect(knob.at.y).toBeCloseTo(114, 9);
  });

  it('stores the axis a knob drag points at in the frame', () => {
    const id = { point: (p: { x: number; y: number }) => p, angle: (t: number) => t };
    const origin = { center: C, spec: { ...DEFAULT_SYMMETRY, angle: 0 }, frame: quarter };
    const out = symmetryHandleChange({ handle: 'angle', group: 'g' }, origin, { x: 50, y: 114 }, { x: 50, y: 120 }, id);
    expect(out.spec!.angle).toBeCloseTo(0, 9);
  });

  it('stores a step drag\'s spacing in the frame\'s units', () => {
    const id = { point: (p: { x: number; y: number }) => p, angle: (t: number) => t };
    const origin = { center: C, spec: { ...DEFAULT_SYMMETRY, kind: 'repeat' as const, angle: 0 }, frame: [2, 0, 0, 2] as const };
    const out = symmetryHandleChange({ handle: 'step', group: 'g' }, origin, { x: 100, y: 50 }, { x: 110, y: 50 }, id);
    expect(out.spec!.spacing).toBeCloseTo(30, 9);
  });
});
