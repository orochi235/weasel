/** A layout drop whose destination or dragged node is removed, locked, hidden, or moved between the last move and the release. */
import { describe, expect, it } from 'vitest';
import type { InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import { moveAction } from './action';
import { createScene, RIGID_POSE_COMPOSITION } from '@weasel-js/core/engine';
import type { NodeId, RectPose, Scene } from '@weasel-js/core';
import type { LayoutStrategy } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';

const free = {
  snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null },
  childPoses: () => new Map(),
  getDropTargets: (_c: unknown, _k: unknown, { members: [d] }: { members: readonly { pose: RectPose }[] }) => [{ pose: d.pose, origin: { x: d.pose.x, y: d.pose.y } }],
  reflowPoses: () => new Map(),
  commitDrop: (_c: unknown, _k: unknown, { members: [d] }: { members: readonly { id: string; originPose: RectPose; pose: RectPose }[] }) =>
    [ops.setPose<RectPose>({ id: d.id, from: d.originPose, to: d.pose, label: 'Drop' })],
} as unknown as LayoutStrategy<unknown>;

/** Drag `ids` from `start` to `current`, answering the release. */
function drag(
  scene: Scene<unknown, string, unknown>, ids: NodeId[], start: { x: number; y: number }, current: { x: number; y: number },
  getLayout: (id: string) => LayoutStrategy<unknown> | null,
) {
  const invoker = moveAction.invoker;
  if (!invoker || invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const base = {
    world: start,
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { operands: { get: () => ids }, scene, layout: { getLayout } },
  };
  const handle: OngoingHandle = invoker.start(base as unknown as InvocationCtx, undefined);
  const delta = { x: current.x - start.x, y: current.y - start.y };
  const at = { ...base, world: current, drag: { start, current, delta } } as unknown as InvocationCtx;
  handle.onMove!(at);
  return () => handle.onEnd!(at, 'commit');
}

function setup() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const box = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 100, height: 100 } });
  const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
  const b = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 20, width: 10, height: 10 } });
  const release = drag(scene as never, [a, b], { x: 5, y: 5 }, { x: 150, y: 150 }, (cid) => (cid === box ? free : null));
  return { scene, box, a, b, release };
}

describe('moveAction — a layout drop with a node removed before the release', () => {
  it('lands nothing when the destination is gone', () => {
    const { scene, box, a, release } = setup();
    scene.remove(box);
    expect(release).not.toThrow();
    expect(scene.get(a)!.parent).toBe(null);
  });

  it('lands the dragged nodes still there when one of them is gone', () => {
    const { scene, box, a, b, release } = setup();
    scene.remove(a);
    expect(release).not.toThrow();
    expect(scene.get(b)!.parent).toBe(box);
  });

  it.each(['setLocked', 'setHidden'] as const)('lands nothing when %s took the destination out of reach', (gate) => {
    const { scene, box, a, b, release } = setup();
    scene[gate](box, true);
    expect(release).not.toThrow();
    expect([scene.get(a)!.parent, scene.get(b)!.parent]).toEqual([null, null]);
  });
});

describe('moveAction — a layout child moved to another parent before the release', () => {
  it('is stored in the container that takes it, in that container\'s frame', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    const from = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 100, height: 100 } });
    const other = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 110, y: 100, width: 50, height: 50 } });
    const child = scene.add({ kind: 'mark', layer: 'main', parent: from, data: {}, pose: { x: 10, y: 10, width: 10, height: 10 } });
    const release = drag(scene as never, [child], { x: 115, y: 115 }, { x: 135, y: 135 }, (id) => (id === from ? free : null));
    scene.move(child, other);
    release();
    expect(scene.get(child)!.parent).toBe(from);
    // Where the last move showed it, less the container's corner; the reparent alone put it 10 further right.
    expect(scene.get(child)!.pose).toMatchObject({ x: 40, y: 30 });
  });
});
