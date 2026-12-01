/** Two layout containers at one depth, on two layers, both under the drop: the one painted on top takes it. */
import { describe, expect, it } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import { moveAction } from './action';
import { createScene } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import type { LayoutStrategy } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';

interface P { x: number; y: number; width: number; height: number }

const layout = {
  snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null },
  childPoses: () => new Map(),
  getDropTargets: (_c: unknown, _k: unknown, { members: [d] }: { members: readonly { pose: P }[] }) => [{ pose: d.pose, origin: { x: d.pose.x, y: d.pose.y } }],
  reflowPoses: () => new Map(),
  commitDrop: (_c: unknown, _k: unknown, { members: [d] }: { members: readonly { id: string; originPose: P }[] }, target: { pose: P }) =>
    [ops.setPose<P>({ id: d.id, from: d.originPose, to: target.pose, label: 'Drop' })],
} as unknown as LayoutStrategy<unknown>;

describe('moveAction — innermost layout drop between containers on two layers', () => {
  it('drops into the container on the upper layer, though it comes first among the roots', () => {
    const scene = createScene<object, 'low' | 'high', P>({ systemLayers: [{ id: 'low' }, { id: 'high' }] });
    const upper = scene.add({ kind: 'group', layer: 'high', data: {}, pose: { x: 100, y: 100, width: 200, height: 200 } });
    const lower = scene.add({ kind: 'group', layer: 'low', data: {}, pose: { x: 100, y: 100, width: 200, height: 200 } });
    const a = scene.add({ kind: 'mark', layer: 'high', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const order = [...scene.renderOrder()];
    expect(order.indexOf(upper)).toBeGreaterThan(order.indexOf(lower));

    const invoker = moveAction.invoker;
    if (!invoker || invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const base = {
      world: { x: 5, y: 5 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [a] as NodeId[] }, scene, layout: { getLayout: (cid: string) => (cid === a ? null : layout) } },
    };
    const drag = { start: { x: 5, y: 5 }, current: { x: 200, y: 200 }, delta: { x: 195, y: 195 } };
    const handle = invoker.start(base as unknown as InvocationCtx, undefined);
    handle.onMove!({ ...base, world: drag.current, drag } as unknown as InvocationCtx);
    handle.onEnd!({ ...base, world: drag.current, drag } as unknown as InvocationCtx, 'commit');

    expect(scene.get(a)!.parent).toBe(upper);
  });
});
