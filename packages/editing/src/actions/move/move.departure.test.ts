/** A drop shows what the container left behind does about it, and the commit lands the same. */
import { describe, expect, it } from 'vitest';
import type { NodeId, RectPose } from '@weasel-js/core';
import {
  createScene, IDENTITY_POSE_COMPOSITION, RIGID_POSE_COMPOSITION, scenePoseFrame, unionOfChildren,
  type ContainerBounds, type LayoutArrival, type LayoutChild, type LayoutStrategy, type PoseComposition, type ReflowTransition,
} from '@weasel-js/core/engine';
import { expectSamePoseForTests as expectSamePose } from '@weasel-js/core/test-seams';
import * as ops from '@weasel-js/core/ops';
import type { InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { moveAction } from './action';

type Depart = (c: { bounds: ContainerBounds }, children: readonly LayoutChild<RectPose>[]) => LayoutArrival<RectPose>;
/** Every pose stored in world coordinates. */
const ABSOLUTE = IDENTITY_POSE_COMPOSITION as unknown as PoseComposition<RectPose>;
const box = (x: number, y: number, width = 20, height = 10): RectPose => ({ x, y, width, height });

const into = {
  snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null },
  childPoses: () => new Map(),
  arrive: () => undefined,
  getDropTargets: (c: { bounds: ContainerBounds }) => [{ pose: box(c.bounds.x, c.bounds.y), origin: { x: c.bounds.x, y: c.bounds.y } }],
  reflowPoses: () => new Map(),
  commitDrop: (_c: unknown, _k: unknown, { members: [d] }: { members: readonly { id: string; originPose: RectPose }[] }, t: { pose: RectPose }) =>
    [ops.setPose<RectPose>({ id: d.id, from: d.originPose, to: t.pose, label: 'Drop' })],
} as unknown as LayoutStrategy<unknown>;
const leaving = (depart: Depart) => ({ childPoses: () => new Map(), depart }) as unknown as LayoutStrategy<unknown>;

/** A source container holding a dragged mark, and an empty one to drop it in. `via` is who knows their layouts: the
 *  nodes that declare them, or only the `layout` dep. */
function world(depart: Depart, via: 'nodes' | 'dep', turn = 0, composition = RIGID_POSE_COMPOSITION) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition });
  const src = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { ...box(0, 0, 100, 60), ...(turn ? { rotation: turn } : {}) } });
  const dst = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(300, 300, 100, 100) });
  const dragged = scene.add({ kind: 'mark', layer: 'main', parent: src, data: {}, pose: box(0, 0) });
  const layouts = new Map<string, LayoutStrategy<unknown>>([[src, leaving(depart)], [dst, into]]);
  const at = (id: NodeId): RectPose => scenePoseFrame(scene as never).world(id) as RectPose;
  /** Drags the mark over `dst`, reads `shown`, and drops it. */
  const drop = <T>(shown: (ghosts: string[]) => T, reflow?: ReflowTransition<unknown>): T => {
    if (via === 'nodes') for (const [id, layout] of layouts) scene.setLayout(id as NodeId, layout as never);
    const getLayout = (id: string) => (via === 'nodes' ? scene.layoutOf(id as NodeId) : layouts.get(id) ?? null);
    const start = at(dragged);
    const from = { x: start.x + 1, y: start.y + 1 };
    const base = {
      world: from, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [dragged] }, scene, layout: { getLayout, ...(reflow ? { reflow } : {}) } },
    };
    const drag = { start: from, current: { x: 350, y: 350 }, delta: { x: 350 - from.x, y: 350 - from.y } };
    const moved = { ...base, world: drag.current, drag } as unknown as InvocationCtx;
    const handle = (moveAction.invoker as OngoingInvoker).start(base as unknown as InvocationCtx, undefined);
    if (!handle) throw new Error('the drag did not start');
    handle.onMove!(moved);
    const read = shown([...(handle.previewIds?.() ?? [])]);
    handle.onEnd!(moved, 'commit');
    expect(scene.get(dragged)!.parent).toBe(dst);
    return read;
  };
  return { scene, src, dst, dragged, at, drop };
}

/** Answers every child that stays, put through `f`. */
const each = (f: (p: RectPose) => RectPose): Depart => (_c, children) => ({ poses: new Map(children.map((c) => [c.id, f(c.pose)])) });
/** Gives back 30 of the container's height. */
const shrink: Depart = (c) => ({ poses: new Map(), bounds: { ...c.bounds, height: c.bounds.height - 30 } });

for (const via of ['nodes', 'dep'] as const) {
  describe(`a drop out of a container laid out by its ${via}`, () => {
    it('shows and lands a sibling mirrored in place', () => {
      const w = world(each((p) => ({ ...p, transform: [-1, 0, 0, 1] })), via);
      const sibling = w.scene.add({ kind: 'mark', layer: 'main', parent: w.src, data: {}, pose: box(50, 40) });
      const shown = w.drop(() => w.at(sibling));
      expect(shown.transform).toEqual([-1, 0, 0, 1]);
      expect(w.at(sibling)).toEqual(shown);
    });

    it('shows and lands the container shrunk once', () => {
      const w = world(shrink, via);
      const shown = w.drop(() => w.at(w.src));
      expect(shown).toMatchObject(box(0, 0, 100, 30));
      expect(w.at(w.src)).toEqual(shown);
    });

    it('shows and lands what a reflowed sibling carries', () => {
      const w = world(each((p) => ({ ...p, x: p.x - 40 })), via);
      const group = w.scene.add({
        kind: 'group', layer: 'main', parent: w.src, data: {}, pose: box(50, 40), dependsOn: 'children', derivePose: unionOfChildren,
      } as never);
      const member = w.scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: box(50, 40) });
      const frame = w.scene.add({ kind: 'group', layer: 'main', parent: w.src, data: {}, pose: box(60, 20) });
      const child = w.scene.add({ kind: 'mark', layer: 'main', parent: frame, data: {}, pose: box(3, 4, 2, 2) });
      const shown = w.drop(() => [w.at(member), w.at(child)]);
      expect(shown[0]).toMatchObject({ x: 10, y: 40 });
      expect(shown[1]).toMatchObject({ x: 23, y: 24 });
      expect([w.at(member), w.at(child)]).toEqual(shown);
    });

    it('undoes to where everything stood', () => {
      const w = world(shrink, via);
      w.drop(() => null);
      w.scene.undo();
      expect(w.at(w.src)).toEqual(box(0, 0, 100, 60));
      expect(w.at(w.dragged)).toEqual(box(0, 0));
    });
  });
}

describe('a container drawn in from its left edge', () => {
  it.each(['nodes', 'dep'] as const)('leaves a child its %s layout does not answer for where it was', (via) => {
    const depart: Depart = (c) => ({ poses: new Map(), bounds: { ...c.bounds, x: c.bounds.x + 30, width: c.bounds.width - 30 } });
    const w = world(depart, via, 0, ABSOLUTE);
    const sibling = w.scene.add({ kind: 'mark', layer: 'main', parent: w.src, data: {}, pose: box(50, 40) });
    const shown = w.drop(() => [w.at(w.src), w.at(sibling)]);
    expect(shown).toEqual([box(30, 0, 70, 60), box(50, 40)]);
    expect([w.at(w.src), w.at(sibling)]).toEqual(shown);
  });
});

describe('what is dragged out of a container that shrinks', () => {
  it('stays under the pointer as the container it is still stored in moves, and is its only ghost', () => {
    const w = world(shrink, 'nodes', Math.PI / 2);
    const start = w.at(w.dragged);
    const [src, dragged, ghosts] = w.drop((ids) => [w.at(w.src), w.at(w.dragged), ids] as const);
    expect(src.height).toBe(30);
    expectSamePose(dragged, { ...start, x: 350 - 1, y: 350 - 1 });
    expect(ghosts).toEqual([w.dragged]);
    expectSamePose(w.at(w.src), src);
  });

  it('puts the container there at once where siblings glide', () => {
    const w = world((c, children) => ({ ...shrink(c, children), ...each((p) => ({ ...p, x: 0 }))(c, children) }), 'nodes');
    const sibling = w.scene.add({ kind: 'mark', layer: 'main', parent: w.src, data: {}, pose: box(50, 10) });
    const calls: [string, string, boolean][] = [];
    const reflow: ReflowTransition<unknown> = {
      glide: (id, _pose, opts) => { calls.push(['glide', id, opts?.from !== undefined]); },
      settle: (id, opts) => { calls.push(['settle', id, opts?.from !== undefined]); },
      stop: (id) => { calls.push(['stop', id, false]); },
      poseOf: () => undefined,
    };
    const shown = w.drop(() => w.at(w.src), reflow);
    expect(shown.height).toBe(30);
    expect(calls).toContainEqual(['glide', w.src, true]);
    expect(calls).toContainEqual(['glide', sibling, false]);
    expect(calls).toContainEqual(['settle', w.dragged, true]);
  });
});
