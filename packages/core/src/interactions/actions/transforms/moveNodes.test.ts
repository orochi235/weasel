import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import type { RectPose } from 'core/scene/types';
import type { AnyScene } from 'core/scene/anyScene';
import { defaultCommitAdapter } from '../defaultCommitAdapter';
import { independentItems, shapeSources } from '../targets/selectionSubtree';
import { moveEachOps, moveNodesOps } from './moveNodes';
import { scenePoseFrame } from './poseFrame';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from 'core/geometry/poseDescriptor';

type Moves = Parameters<typeof moveEachOps>[1];

/** A frame group at (100, 100), turned `rotation`, holding `child`, which holds `grandchild`. */
function nested(rotation = 0) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const group = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 40, height: 40, rotation } });
  const child = scene.add({ kind: 'group', layer: 'main', parent: group, data: {}, pose: { x: 10, y: 10, width: 20, height: 20 } });
  const grandchild = scene.add({ kind: 'mark', layer: 'main', parent: child, data: {}, pose: { x: 5, y: 5, width: 5, height: 5 } });
  return { scene: scene as unknown as AnyScene, group, child, grandchild };
}

/** Each id's world (x, y) after `moves` commit. */
function after(scene: AnyScene, moves: Moves, ids: readonly string[]) {
  scene.applyBatch(moveEachOps(scene, moves), 'Move', defaultCommitAdapter(scene));
  const frame = scenePoseFrame(scene);
  return ids.map((id) => {
    const p = frame.world(id as never) as RectPose;
    return [p.x, p.y];
  });
}

const worldOf = (scene: AnyScene, id: string) => {
  const p = scenePoseFrame(scene).world(id as never) as RectPose;
  return [p.x, p.y];
};

const closeTo = (got: number[][], want: number[][]) => {
  got.forEach((p, i) => p.forEach((v, j) => expect(v).toBeCloseTo(want[i]![j]!, 6)));
};

describe('moveEachOps', () => {
  it('moves the authored pose when the only derivation source is missing', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const source = scene.mintId();
    const label = scene.add({
      kind: 'mark', layer: 'main', data: {}, pose: { x: 10, y: 20, width: 1, height: 1 },
      dependsOn: [source], derivePose: (_node, deps) => deps[0]?.pose ?? null,
    });
    scene.add({ id: source, kind: 'mark', layer: 'main', data: {}, pose: { x: 4, y: 7, width: 1, height: 1 } });
    scene.undo();
    expect(scene.get(source)).toBeUndefined();
    const target = scene as unknown as AnyScene;
    expect(shapeSources(target, [label])).toEqual([label]);
    closeTo(after(target, [{ ids: [label], dx: 5, dy: 9 }], [label]), [[15, 29]]);
  });

  it('keeps a selected source outside a group that holds its dependent', () => {
    const { scene, group } = nested();
    const outside = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 200, y: 5, width: 2, height: 2 } });
    scene.add({
      kind: 'mark', layer: 'main', parent: group, data: {}, pose: { x: 0, y: 0, width: 1, height: 1 },
      dependsOn: [outside], derivePose: (_node, deps) => deps[0]?.pose ?? null,
    });
    const frame = scenePoseFrame(scene);
    for (const ids of [[group, outside], [outside, group]]) {
      expect(independentItems(scene, frame, ids)).toEqual(ids);
      expect(independentItems(scene, frame, ids, shapeSources)).toEqual(ids);
    }
  });

  it('moves a node a zero-delta entry reaches by the later entry that moves it', () => {
    const scene = createScene<object, 'main', { x: number; y: number; width: number; height: number }>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const b = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 50, y: 0, width: 10, height: 10 } });
    const ops = moveEachOps(scene as unknown as AnyScene, [{ ids: [a], dx: 0, dy: 0 }, { ids: [a, b], dx: 5, dy: 0 }]);
    expect(ops.map((op) => (op.args as { id: string }).id)).toEqual([a, b]);
  });

  it('moves a child named after its moving group with the group', () => {
    const { scene, group, child } = nested();
    const [g0, c0] = [worldOf(scene, group), worldOf(scene, child)];
    closeTo(after(scene, [{ ids: [group], dx: 10, dy: 0 }, { ids: [child], dx: 20, dy: 0 }], [group, child]),
      [[g0[0]! + 10, g0[1]!], [c0[0]! + 10, c0[1]!]]);
  });

  it('moves a child named before its moving group by its own delta', () => {
    const { scene, group, child } = nested();
    const [g0, c0] = [worldOf(scene, group), worldOf(scene, child)];
    closeTo(after(scene, [{ ids: [child], dx: 20, dy: 0 }, { ids: [group], dx: 10, dy: 0 }], [group, child]),
      [[g0[0]! + 10, g0[1]!], [c0[0]! + 20, c0[1]!]]);
  });

  it('lets a zero-delta entry for a child claim nothing, so it moves with its group', () => {
    const { scene, group, child } = nested();
    const c0 = worldOf(scene, child);
    closeTo(after(scene, [{ ids: [child], dx: 0, dy: 0 }, { ids: [group], dx: 10, dy: 5 }], [child]),
      [[c0[0]! + 10, c0[1]! + 5]]);
  });

  it('gives a child under a turned frame its own world delta', () => {
    const { scene, group, child } = nested(Math.PI / 3);
    const [g0, c0] = [worldOf(scene, group), worldOf(scene, child)];
    closeTo(after(scene, [{ ids: [child], dx: 20, dy: -7 }, { ids: [group], dx: 10, dy: 3 }], [group, child]),
      [[g0[0]! + 10, g0[1]! + 3], [c0[0]! + 20, c0[1]! - 7]]);
  });

  it('gives a grandchild named first its own delta under a group moved by another', () => {
    const { scene, group, child, grandchild } = nested();
    const [c0, gc0] = [worldOf(scene, child), worldOf(scene, grandchild)];
    closeTo(after(scene, [{ ids: [grandchild], dx: 0, dy: 30 }, { ids: [group], dx: 10, dy: 0 }], [child, grandchild]),
      [[c0[0]! + 10, c0[1]!], [gc0[0]!, gc0[1]! + 30]]);
  });

  it('applies a lead that changes depth when the projected offset is zero', () => {
    type Pose3 = RectPose & { z: number };
    // A 3D host's descriptor: the lead's world change lands as it is, depth included.
    const descriptor = {
      ...RECT_POSE_DESCRIPTOR,
      translate: (p: Pose3, dx: number, dy: number, lead?: { from: Pose3; to: Pose3 }) => lead
        ? { ...p, x: p.x + lead.to.x - lead.from.x, y: p.y + lead.to.y - lead.from.y, z: p.z + lead.to.z - lead.from.z }
        : { ...p, x: p.x + dx, y: p.y + dy },
    } as unknown as PoseDescriptor<unknown>;
    const scene = createScene<object, 'main', Pose3>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, z: 0, width: 10, height: 10 } });
    const from = { x: 0, y: 0, z: 0, width: 10, height: 10 };
    const lead = { from, to: { ...from, z: 7 } };
    const ops = moveNodesOps(scene as unknown as AnyScene, [a], { dx: 0, dy: 0, lead }, { poseDescriptor: descriptor });
    expect(ops.map((op) => (op.args as { to: Pose3 }).to.z)).toEqual([7]);
    // A lead that changes nothing still goes nowhere.
    expect(moveNodesOps(scene as unknown as AnyScene, [a], { dx: 0, dy: 0, lead: { from, to: { ...from } } }, { poseDescriptor: descriptor })).toEqual([]);
  });

  it('writes one op for a group moved alone, carrying what it holds', () => {
    const { scene, group } = nested();
    const ops = moveNodesOps(scene, [group], { dx: 10, dy: 0 });
    expect(ops.map((op) => (op.args as { id: string }).id)).toEqual([group]);
  });
});

// Under the identity composition a container carries nothing, so moving it writes everything under it too.
describe('moveNodesOps under the identity composition', () => {
  function absolute(composition?: typeof IDENTITY_POSE_COMPOSITION) {
    const scene = createScene<object, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      ...(composition ? { composition: composition as never } : {}),
    });
    const group = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 40, height: 40 } });
    const inner = scene.add({ kind: 'group', layer: 'main', parent: group, data: {}, pose: { x: 110, y: 110, width: 20, height: 20 } });
    const leaf = scene.add({ kind: 'mark', layer: 'main', parent: inner, data: {}, pose: { x: 115, y: 115, width: 5, height: 5 } });
    return { scene: scene as unknown as AnyScene, group, inner, leaf };
  }
  const nudge = (scene: AnyScene, ids: string[]) =>
    scene.applyBatch(moveNodesOps(scene, ids, { dx: 10, dy: 0 }), 'Move', defaultCommitAdapter(scene));

  it('moves a stored group\'s children and grandchildren with it', () => {
    const { scene, group, inner, leaf } = absolute(IDENTITY_POSE_COMPOSITION);
    nudge(scene, [group]);
    expect([group, inner, leaf].map((id) => worldOf(scene, id))).toEqual([[110, 100], [120, 110], [125, 115]]);
  });

  it('moves a nested group\'s child with it, and the child once when both are named', () => {
    const { scene, inner, leaf } = absolute(IDENTITY_POSE_COMPOSITION);
    nudge(scene, [inner, leaf]);
    expect([inner, leaf].map((id) => worldOf(scene, id))).toEqual([[120, 110], [125, 115]]);
  });

  it('writes only the group in a composing scene', () => {
    const { scene, group } = absolute();
    const ops = moveNodesOps(scene, [group], { dx: 10, dy: 0 });
    expect(ops.map((op) => (op.args as { id: string }).id)).toEqual([group]);
  });
});
