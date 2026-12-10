/**
 * A source container's departure that turns a sibling in place, with its box unchanged, lands that turn.
 */
import { describe, expect, it } from 'vitest';
import type { InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import { moveAction } from './action';
import { createScene } from '@weasel-js/core/engine';
import type { NodeId, RectPose } from '@weasel-js/core';
import type { ContainerBounds, LayoutChild, LayoutStrategy } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';

const slot = (b: ContainerBounds): RectPose => ({ x: b.x, y: b.y, width: 20, height: 10 });
const into = {
  snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null },
  childPoses: () => new Map(),
  getDropTargets: (c: { bounds: ContainerBounds }) => [{ pose: slot(c.bounds), origin: { x: c.bounds.x, y: c.bounds.y } }],
  reflowPoses: () => new Map(),
  commitDrop: (_c: unknown, _k: unknown, { members: [d] }: { members: readonly { id: string; originPose: RectPose }[] }, target: { pose: RectPose }) => [
    ops.setPose<RectPose>({ id: d.id, from: d.originPose, to: target.pose, label: 'Drop' }),
  ],
} as unknown as LayoutStrategy<unknown>;
const turning = {
  childPoses: () => new Map(),
  depart: (_c: unknown, children: readonly LayoutChild<RectPose>[]) => ({
    poses: new Map(children.map((ch) => [ch.id, { ...ch.pose, rotation: Math.PI / 2 }])),
  }),
} as unknown as LayoutStrategy<unknown>;

describe('moveAction — a source reflow that only turns a sibling', () => {
  it('commits the turn', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const src = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 100 } });
    const dst = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 300, y: 300, width: 100, height: 100 } });
    const dragged = scene.add({ kind: 'mark', layer: 'main', parent: src, data: {}, pose: { x: 0, y: 0, width: 20, height: 10 } });
    const sibling = scene.add({ kind: 'mark', layer: 'main', parent: src, data: {}, pose: { x: 50, y: 50, width: 10, height: 10 } });
    const invoker = moveAction.invoker;
    if (!invoker || invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const layouts = new Map<string, LayoutStrategy<unknown>>([[src, turning], [dst, into]]);
    const base = {
      world: { x: 10, y: 5 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [dragged] as NodeId[] }, scene, layout: { getLayout: (cid: string) => layouts.get(cid) ?? null } },
    };
    const drag = { start: { x: 10, y: 5 }, current: { x: 350, y: 350 }, delta: { x: 340, y: 345 } };
    const handle: OngoingHandle = invoker.start(base as unknown as InvocationCtx, undefined);
    const at = { ...base, world: drag.current, drag } as unknown as InvocationCtx;
    handle.onMove!(at);
    handle.onEnd!(at, 'commit');
    expect(scene.get(dragged)!.parent).toBe(dst);
    expect(scene.get(sibling)!.pose.rotation).toBeCloseTo(Math.PI / 2, 9);
  });
});
