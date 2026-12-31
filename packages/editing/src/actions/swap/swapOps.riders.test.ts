/** Two nodes swapped across parallax layers trade the places seen, and what each holds goes with it. */
import { describe, expect, it } from 'vitest';
import { carryPose, defaultCommitAdapter, invertPlane, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { createScene, RECT_POSE_DESCRIPTOR, scenePoseFrame, unionOfChildren } from '@weasel-js/core/engine';
import { expectSamePoseForTests as expectSamePose } from '@weasel-js/core/test-seams';
import { swapOps } from './swapOps';

type Layer = 'main' | 'far' | 'top';
const PLANES = { main: null, far: { scale: { x: 0.5, y: 0.5 }, offset: { x: 0, y: 0 } }, top: null } as const;
const at = (x: number, y: number, size = 10): RectPose => ({ x, y, width: size, height: size });

function world() {
  const scene = createScene<object, Layer, RectPose>({ systemLayers: [{ id: 'main' }, { id: 'far' }, { id: 'top' }] });
  const seen = (id: NodeId): RectPose => carryPose(
    RECT_POSE_DESCRIPTOR as never, scenePoseFrame(scene as never).world(id), invertPlane(PLANES[scene.get(id)!.layer]),
  ) as RectPose;
  const swap = (a: NodeId, b: NodeId): void => {
    const ops = swapOps(scene as never, a, b, { view: { planeOf: (l: Layer) => PLANES[l] } as never });
    scene.applyBatch(ops!, 'Swap', defaultCommitAdapter(scene as never));
  };
  return { scene, seen, swap };
}

describe('swapOps across planes', () => {
  it('keeps a frame\'s child in place on it as the frame changes layer', () => {
    const { scene, seen, swap } = world();
    const frame = scene.add({ kind: 'group', layer: 'main', data: {}, pose: at(0, 0, 40) });
    const child = scene.add({ kind: 'mark', layer: 'far', parent: frame, data: {}, pose: at(8, 4) });
    const other = scene.add({ kind: 'mark', layer: 'top', data: {}, pose: at(100, 0, 40) });
    const before = seen(child);
    swap(frame, other);
    expect(scene.get(child)!.layer).toBe('top');
    expectSamePose(seen(child), { ...before, x: before.x + 100 });
  });

  it('trades the places two nodes are seen at, an envelope\'s members included', () => {
    const { scene, seen, swap } = world();
    const group = scene.add({ kind: 'group', layer: 'main', data: {}, pose: at(0, 0), dependsOn: 'children', derivePose: unionOfChildren } as never);
    const left = scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: at(10, 0) });
    const right = scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: at(30, 0) });
    const other = scene.add({ kind: 'mark', layer: 'far', data: {}, pose: at(100, 50) });
    const was = seen(other);
    swap(group, other);
    expect(scene.get(right)!.layer).toBe('far');
    expect(seen(left)).toMatchObject({ x: was.x, y: was.y });
    expect(seen(right)).toMatchObject({ x: was.x + 20, y: was.y });
    expect(seen(other)).toMatchObject({ x: 10, y: 0 });
  });
});
