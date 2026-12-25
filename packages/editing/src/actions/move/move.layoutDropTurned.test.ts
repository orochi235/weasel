/**
 * A drop into a layout container turned a quarter: the strategy's drag hooks
 * see the container upright, in its own frame, so its slots run along the
 * container's axes in the preview and in the commit.
 */
import { describe, expect, it } from 'vitest';
import type { InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import { moveAction } from './action';
import { createScene, RIGID_POSE_COMPOSITION, scenePoseFrame } from '@weasel-js/core/engine';
import { expectSamePoseForTests as expectSamePose } from '@weasel-js/core/test-seams';
import type { NodeId, RectPose } from '@weasel-js/core';
import type { ContainerBounds, LayoutChild, LayoutStrategy } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';

/** Rows 10 tall down the container from its top: the drop takes the first,
 *  and the children already there shift down a row. */
function rows(seen: { bounds: ContainerBounds[]; children: RectPose[] }) {
  const slot = (b: ContainerBounds): RectPose => ({ x: b.x, y: b.y, width: b.width, height: 10 });
  const down = (p: RectPose): RectPose => ({ ...p, y: p.y + 10 });
  return {
    snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null },
    childPoses: () => new Map(),
    getDropTargets: (c: { bounds: ContainerBounds }, children: LayoutChild<RectPose>[]) => {
      seen.bounds.push(c.bounds);
      seen.children.push(...children.map((k) => k.pose));
      return [{ pose: slot(c.bounds), origin: { x: c.bounds.x, y: c.bounds.y } }];
    },
    reflowPoses: (_c: unknown, children: LayoutChild<RectPose>[], { members: [d] }: { members: readonly { id: string }[] }) =>
      new Map(children.filter((k) => k.id !== d.id).map((k) => [k.id, down(k.pose)])),
    commitDrop: (_c: unknown, children: LayoutChild<RectPose>[], { members: [d] }: { members: readonly { id: string; originPose: RectPose }[] }, target: { pose: RectPose }) => [
      ...children.filter((k) => k.id !== d.id).map((k) =>
        ops.setPose<RectPose>({ id: k.id, from: k.pose, to: down(k.pose), label: 'Shift' })),
      ops.setPose<RectPose>({ id: d.id, from: d.originPose, to: target.pose, label: 'Drop' }),
    ],
  } as unknown as LayoutStrategy<unknown>;
}

describe('moveAction — layout drop into a turned container', () => {
  it('hands the strategy the container upright and lands the drop along its axes', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    // 50 wide and 200 tall, turned about its center (125, 200).
    const box = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 50, height: 200, rotation: Math.PI / 2 } });
    const held = scene.add({ kind: 'mark', layer: 'main', parent: box, data: {}, pose: { x: 0, y: 0, width: 50, height: 10 } });
    const dragged = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 20, height: 10 } });
    const seen = { bounds: [] as ContainerBounds[], children: [] as RectPose[] };
    const layout = rows(seen);

    const invoker = moveAction.invoker;
    if (!invoker || invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const base = {
      world: { x: 0, y: 0 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {
        operands: { get: () => [dragged] as NodeId[] },
        scene,
        layout: { getLayout: (cid: string) => (cid === box ? layout : null) },
      },
    };
    // The dragged box's center (10, 5) onto the container's (125, 200).
    const drag = { start: { x: 10, y: 5 }, current: { x: 125, y: 200 }, delta: { x: 115, y: 195 } };
    const handle: OngoingHandle = invoker.start(base as unknown as InvocationCtx, undefined);
    handle.onMove!({ ...base, world: drag.current, drag } as unknown as InvocationCtx);

    expect(seen.bounds[0]).toEqual({ x: 100, y: 100, width: 50, height: 200 });
    expectSamePose(seen.children[0], { x: 100, y: 100, width: 50, height: 10 });
    const frame = RIGID_POSE_COMPOSITION.compose(scene.get(box)!.pose, { x: 0, y: 10, width: 50, height: 10 });
    expectSamePose(scenePoseFrame(scene as never).world(held) as RectPose, frame);

    handle.onEnd!({ ...base, world: drag.current, drag } as unknown as InvocationCtx, 'commit');
    expect(scene.get(dragged)!.parent).toBe(box);
    expectSamePose(scene.get(dragged)!.pose, { x: 0, y: 0, width: 50, height: 10 });
    expectSamePose(scene.get(held)!.pose, { x: 0, y: 10, width: 50, height: 10 });
  });

  /** Drop a 20×10 box's center on `at` beside a 50×200 container turned a quarter whose strategy declares
   *  `region`, and say whether the container took it. */
  function dropOnRegion(region: NonNullable<LayoutStrategy<unknown>['dropRegion']>, at: (lx: number, ly: number) => { x: number; y: number }, lx: number, ly: number) {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    const pose = { x: 100, y: 100, width: 50, height: 200, rotation: Math.PI / 2 };
    const box = scene.add({ kind: 'group', layer: 'main', data: {}, pose });
    const dragged = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 20, height: 10 } });
    const layout = { ...rows({ bounds: [], children: [] }), dropRegion: region } as LayoutStrategy<unknown>;
    const invoker = moveAction.invoker;
    if (!invoker || invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const base = {
      world: { x: 0, y: 0 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: {
        operands: { get: () => [dragged] as NodeId[] },
        scene,
        layout: { getLayout: (cid: string) => (cid === box ? layout : null) },
      },
    };
    const to = at(lx, ly);
    const drag = { start: { x: 10, y: 5 }, current: to, delta: { x: to.x - 10, y: to.y - 5 } };
    const handle: OngoingHandle = invoker.start(base as unknown as InvocationCtx, { params: { layoutDropTarget: 'region' } });
    handle.onMove!({ ...base, world: to, drag } as unknown as InvocationCtx);
    handle.onEnd!({ ...base, world: to, drag } as unknown as InvocationCtx, 'commit');
    return scene.get(dragged)!.parent === box;
  }
  /** World point of the container's upright local point. */
  const worldOf = (lx: number, ly: number) => {
    const p = RIGID_POSE_COMPOSITION.compose({ x: 100, y: 100, width: 50, height: 200, rotation: Math.PI / 2 }, { x: lx, y: ly, width: 0, height: 0 }) as RectPose;
    return { x: p.x + p.width / 2, y: p.y + p.height / 2 };
  };

  it('hands dropRegion the upright bounds and tests a region path along the container\'s own axes', () => {
    const seen: ContainerBounds[] = [];
    // The leading half of the container, cut along its own length.
    const half = (c: { bounds: ContainerBounds }) => {
      seen.push(c.bounds);
      return { kind: 'rect' as const, x: 0, y: 0, width: 50, height: 100 };
    };
    expect(dropOnRegion(half, worldOf, 25, 50)).toBe(true);
    expect(seen[0]).toEqual({ x: 100, y: 100, width: 50, height: 200 });
    expect(dropOnRegion(half, worldOf, 25, 165)).toBe(false);
  });

  it('hands a region predicate the point in the container\'s upright frame', () => {
    const local: Array<{ x: number; y: number }> = [];
    const predicate = () => (p: { x: number; y: number }) => { local.push(p); return p.y < 100; };
    expect(dropOnRegion(predicate, worldOf, 25, 50)).toBe(true);
    expect(local[0].x).toBeCloseTo(25, 6);
    expect(local[0].y).toBeCloseTo(50, 6);
    expect(dropOnRegion(predicate, worldOf, 25, 165)).toBe(false);
  });
});
