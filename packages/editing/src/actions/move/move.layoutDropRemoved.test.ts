/** A layout drop whose destination, dragged node, or reflowed sibling is removed between the last move and the release. */
import { describe, expect, it } from 'vitest';
import type { InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import { moveAction } from './action';
import { createScene } from '@weasel-js/core/engine';
import type { NodeId, RectPose } from '@weasel-js/core';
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

function setup() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const box = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 100, height: 100 } });
  const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
  const b = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 20, width: 10, height: 10 } });
  const invoker = moveAction.invoker;
  if (!invoker || invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const base = {
    world: { x: 5, y: 5 },
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { operands: { get: () => [a, b] as NodeId[] }, scene, layout: { getLayout: (cid: string) => (cid === box ? free : null) } },
  };
  const drag = { start: { x: 5, y: 5 }, current: { x: 150, y: 150 }, delta: { x: 145, y: 145 } };
  const handle: OngoingHandle = invoker.start(base as unknown as InvocationCtx, undefined);
  const at = { ...base, world: drag.current, drag } as unknown as InvocationCtx;
  handle.onMove!(at);
  return { scene, box, a, b, release: () => handle.onEnd!(at, 'commit') };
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
});
