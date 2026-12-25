import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/types';
import type { AnyScene } from 'core/scene/anyScene';
import { defaultCommitAdapter } from './defaultCommitAdapter';
import { moveEachOps, moveNodesOps } from './moveNodes';
import { scenePoseFrame } from './poseFrame';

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

  it('writes one op for a group moved alone, carrying what it holds', () => {
    const { scene, group } = nested();
    const ops = moveNodesOps(scene, [group], { dx: 10, dy: 0 });
    expect(ops.map((op) => (op.args as { id: string }).id)).toEqual([group]);
  });
});
