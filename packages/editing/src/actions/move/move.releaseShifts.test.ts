/** Several children let go outside a layout whose `releaseDrop` opens a slot by shifting a sibling: each release sees the ones before it. */
import { describe, expect, it } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import type { NodeId, RectPose } from '@weasel-js/core';
import { createScene, type LayoutChild, type LayoutStrategy } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';
import { moveAction } from './action';

const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
/** Sends each child to slot 0, moving whatever holds a slot up one to open it. */
const pushing = {
  snap: { pickTarget: () => null }, childPoses: () => new Map(), getDropTargets: () => [], reflowPoses: () => new Map(),
  releaseDrop: (_c: unknown, children: readonly LayoutChild<RectPose>[], dragged: { id: string; originPose: RectPose }) => [
    ...children.map((c) => ops.setPose<RectPose>({ id: c.id, from: c.pose, to: at(c.pose.x + 10) })),
    ops.setPose<RectPose>({ id: dragged.id, from: dragged.originPose, to: at(0) }),
  ],
} as unknown as LayoutStrategy<unknown>;

describe('moveAction — two children released home into a layout that makes room', () => {
  it('ends with no two children in one slot', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const row = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 30, height: 10 } });
    const [stays, a, b] = [0, 10, 20].map((x) => scene.add({ kind: 'mark', layer: 'main', parent: row, data: {}, pose: at(x) })) as [NodeId, NodeId, NodeId];
    const start = { x: 15, y: 5 };
    const current = { x: 15, y: 305 };
    const base = {
      world: start, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [a, b] }, scene, layout: { getLayout: (id: string) => (id === row ? pushing : null) } },
    };
    const invoker = moveAction.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = invoker.start(base as unknown as InvocationCtx, undefined);
    const end = { ...base, world: current, drag: { start, current, delta: { x: 0, y: 300 } } } as unknown as InvocationCtx;
    handle.onMove!(end);
    handle.onEnd!(end, 'commit');
    expect([b, a, stays].map((id) => scene.get(id)!.pose.x)).toEqual([0, 10, 20]);
  });
});
