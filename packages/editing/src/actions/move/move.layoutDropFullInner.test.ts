/** A full layout inside another: the drop over the inner one falls to the outer one, which has room. */
import { describe, expect, it } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import { moveAction } from './action';
import { createScene } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import type { LayoutStrategy } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';

interface P { x: number; y: number; width: number; height: number }

const layoutWith = (targets: () => unknown[]) => ({
  snap: { pickTarget: (ts: unknown[]) => ts[0] ?? null },
  childPoses: () => new Map(),
  getDropTargets: targets,
  reflowPoses: () => new Map(),
  commitDrop: (_c: unknown, _k: unknown, { members: [dragged] }: { members: readonly { id: string; originPose: P }[] }, target: { pose: P }) =>
    [ops.setPose<P>({ id: dragged.id, from: dragged.originPose, to: target.pose, label: 'Drop' })],
}) as unknown as LayoutStrategy<unknown>;

describe('moveAction — a layout drop over a full inner layout', () => {
  it('lands in the enclosing layout that has room', () => {
    const scene = createScene<object, 'main', P>({ systemLayers: [{ id: 'main' }] });
    const outer = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 300, height: 300 } });
    const inner = scene.add({ kind: 'group', layer: 'main', parent: outer, data: {}, pose: { x: 50, y: 50, width: 100, height: 100 } });
    const mark = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 40, height: 40 } });
    const slot: P = { x: 300, y: 300, width: 40, height: 40 };
    const layouts = new Map<string, LayoutStrategy<unknown>>([
      [outer, layoutWith(() => [{ pose: slot, origin: { x: slot.x, y: slot.y } }])],
      [inner, layoutWith(() => [])],
    ]);
    const invoker = moveAction.invoker;
    if (!invoker || invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const base = {
      world: { x: 0, y: 0 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {
        operands: { get: () => [mark] as NodeId[] },
        scene,
        layout: { getLayout: (cid: string) => layouts.get(cid) ?? null },
      },
    };
    // The mark's center lands at (200, 200), inside the inner layout.
    const drag = { start: { x: 20, y: 20 }, current: { x: 200, y: 200 }, delta: { x: 180, y: 180 } };
    const handle = invoker.start(base as unknown as InvocationCtx, undefined);
    handle.onMove!({ ...base, world: drag.current, drag } as unknown as InvocationCtx);
    handle.onEnd!({ ...base, world: drag.current, drag } as unknown as InvocationCtx, 'commit');

    expect(scene.get(mark)!.parent).toBe(outer);
    expect(scene.get(mark)!.pose).toEqual({ x: 200, y: 200, width: 40, height: 40 });
  });
});
