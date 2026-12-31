/**
 * What a resize constraint is shown: `ctx.startBox` and `ctx.currentBox` measured
 * the way the resize measures the box, and a proposed pose in the frame the
 * box is drawn in.
 */
import { describe, expect, it } from 'vitest';
import { createScene, RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '@weasel-js/core/engine';
import { asNodeId, type BoundsConstraint, type Scene } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { InvocationCtx, ResizeAnchor, NodeId } from '@weasel-js/routing';
import { resizeAction } from './action';

const A = asNodeId('a');
const B = asNodeId('b');
const BOTTOM_RIGHT: ResizeAnchor = { x: 'min', y: 'min' };

function drag(
  scene: Scene<unknown, string, unknown>,
  constraints: BoundsConstraint[],
  from: { x: number; y: number },
  to: { x: number; y: number },
  extra: Record<string, unknown> = {},
  anchor: ResizeAnchor = BOTTOM_RIGHT,
  ids: readonly NodeId[] = [A],
): void {
  const ctx = (at: { x: number; y: number }) => ({
    world: at,
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { operands: { get: () => [...ids] }, scene, resizePolicy: { constraints, expandIds: (ids: string[]) => ids }, ...extra },
    drag: {
      start: from, current: at, delta: { x: at.x - from.x, y: at.y - from.y },
      affordance: { kind: 'handle:corner', targetIds: [...ids], anchor },
    },
  }) as unknown as InvocationCtx;
  const invoker = resizeAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(ctx(from), undefined);
  handle.onMove!(ctx(to));
  handle.onEnd!(ctx(to), 'commit');
}

describe('a resize constraint', () => {
  it("reads the start and current box through the node's pose descriptor", () => {
    type Padded = Bounds & { padding: number };
    const padded: PoseDescriptor<Padded> = {
      ...(RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<Padded>),
      getBounds: (p) => ({ x: p.x - p.padding, y: p.y - p.padding, width: p.width + 2 * p.padding, height: p.height + 2 * p.padding }),
      remapBounds: (p, _s, d) => ({ ...p, x: d.x + p.padding, y: d.y + p.padding, width: d.width - 2 * p.padding, height: d.height - 2 * p.padding }),
    };
    const scene = createScene<unknown, 'main', Padded>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: A, kind: 'mark', layer: 'main', data: {}, pose: { x: 10, y: 10, width: 80, height: 80, padding: 10 } });
    let origin: Bounds | undefined;
    let current: Bounds | undefined;
    const watch: BoundsConstraint = { onEnd: (ctx) => { origin = ctx.startBox; current = ctx.currentBox; } };
    drag(scene as never, [watch], { x: 100, y: 100 }, { x: 120, y: 100 }, { poseDescriptor: padded });
    expect(origin).toMatchObject({ x: 0, y: 0, width: 100, height: 100 });
    expect(current).toMatchObject({ x: 0, y: 0, width: 120, height: 100 });
  });

  it('is proposed a pose in the frame the box is drawn in, before and after a constraint rewrites it', () => {
    const scene = createScene<unknown, 'main', Bounds>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: A, kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 4 } });
    const seen: (number | undefined)[] = [];
    const first: BoundsConstraint = { onMove: (_ctx, { pose }) => { seen.push(pose.rotation); return { pose: { x: pose.x, y: pose.y, width: pose.width, height: pose.height } }; } };
    const second: BoundsConstraint = { onMove: (_ctx, { pose }) => { seen.push(pose.rotation); return undefined; } };
    drag(scene as never, [first, second], { x: 50, y: 50 }, { x: 60, y: 60 });
    // Both constraints, on the move's frame and the release's.
    expect(seen).toHaveLength(4);
    for (const r of seen) expect(r).toBeCloseTo(Math.PI / 4);
  });

  it('on a two-node resize, reads the one box around both, whichever id it looks for', () => {
    const scene = createScene<unknown, 'main', Bounds>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: A, kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 40, height: 40 } });
    scene.add({ id: B, kind: 'mark', layer: 'main', data: {}, pose: { x: 60, y: 60, width: 40, height: 40 } });
    let ids: readonly string[] = [];
    let start: Bounds | undefined;
    let current: Bounds | undefined;
    const watch: BoundsConstraint = {
      onEnd: (ctx) => { ids = [...ctx.draggedIds]; start = ctx.startBox; current = ctx.currentBox; },
    };
    drag(scene as never, [watch], { x: 100, y: 100 }, { x: 150, y: 100 }, {}, BOTTOM_RIGHT, [A, B]);
    expect(ids).toEqual([A, B]);
    expect(start).toMatchObject({ x: 0, y: 0, width: 100, height: 100 });
    expect(current).toMatchObject({ x: 0, y: 0, width: 150, height: 100 });
  });
});
