/** A drop shows what the container left behind does about it, and the commit lands the same. */
import { describe, expect, it } from 'vitest';
import type { RectPose } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import {
  createScene, IDENTITY_POSE_COMPOSITION, RIGID_POSE_COMPOSITION, sceneMutators, scenePoseFrame, unionOfChildren,
  type ContainerBounds, type LayoutArrival, type LayoutChild, type LayoutStrategy, type PoseComposition, type ReflowTransition,
} from '@weasel-js/core/engine';
import { expectSamePoseForTests as expectSamePose } from '@weasel-js/core/test-seams';
import * as ops from '@weasel-js/core/ops';
import type { InvocationCtx, OngoingInvoker, NodeId } from '@weasel-js/routing';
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

interface DropOptions {
  reflow?: ReflowTransition<unknown>;
  to?: { x: number; y: number };
  applyOps?: (ops: Op[], label: string) => void | boolean;
  /** Runs between the last move and the release. */
  during?: () => void;
  /** What the `layout` dep answers for a layout. */
  asDep?: (layout: LayoutStrategy<unknown>) => LayoutStrategy<unknown>;
  params?: object;
}

/** A source container holding a dragged mark, and an empty one to drop it in. `via` is who knows their layouts: the
 *  nodes that declare them, or only the `layout` dep. */
function world(depart: Depart, via: 'nodes' | 'dep', turn = 0, composition = RIGID_POSE_COMPOSITION) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition });
  const src = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { ...box(0, 0, 100, 60), ...(turn ? { rotation: turn } : {}) } });
  const dst = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(300, 300, 100, 100) });
  const dragged = scene.add({ kind: 'mark', layer: 'main', parent: src, data: {}, pose: box(0, 0) });
  const layouts = new Map<string, LayoutStrategy<unknown>>([[src, leaving(depart)], [dst, into]]);
  const at = (id: NodeId): RectPose => scenePoseFrame(scene as never).world(id) as RectPose;
  /** Drags the mark to `to`, over `dst` unless given, reads `shown`, and drops it. */
  const drop = <T>(shown: (ghosts: string[]) => T, { reflow, to = { x: 350, y: 350 }, applyOps, during, asDep = (l) => l, params }: DropOptions = {}): T => {
    if (via === 'nodes') for (const [id, layout] of layouts) scene.setLayout(id as NodeId, layout as never);
    const getLayout = (id: string) => {
      const layout = via === 'nodes' ? scene.layoutOf(id as NodeId) as LayoutStrategy<unknown> | null : layouts.get(id) ?? null;
      return layout && asDep(layout);
    };
    const start = at(dragged);
    const from = { x: start.x + 1, y: start.y + 1 };
    const base = {
      world: from, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [dragged] }, scene, layout: { getLayout, ...(reflow ? { reflow } : {}) }, ...(applyOps ? { applyOps } : {}) },
    };
    const drag = { start: from, current: to, delta: { x: to.x - from.x, y: to.y - from.y } };
    const moved = { ...base, world: drag.current, drag } as unknown as InvocationCtx;
    const handle = (moveAction.invoker as OngoingInvoker).start(base as unknown as InvocationCtx, params && ({ params } as never));
    if (!handle) throw new Error('the drag did not start');
    handle.onMove!(moved);
    const read = shown([...(handle.previewIds?.() ?? [])]);
    during?.();
    handle.onEnd!(moved, 'commit');
    return read;
  };
  /** `drop`, checked to have landed the mark in `dst`. */
  const dropIn = <T>(shown: (ghosts: string[]) => T, options?: DropOptions): T => {
    const read = drop(shown, options);
    expect(scene.get(dragged)!.parent).toBe(dst);
    return read;
  };
  return { scene, src, dst, dragged, layouts, at, drop, dropIn };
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
      const shown = w.dropIn(() => w.at(sibling));
      expect(shown.transform).toEqual([-1, 0, 0, 1]);
      expect(w.at(sibling)).toEqual(shown);
    });

    it('shows and lands the container shrunk once', () => {
      const w = world(shrink, via);
      const shown = w.dropIn(() => w.at(w.src));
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
      const shown = w.dropIn(() => [w.at(member), w.at(child)]);
      expect(shown[0]).toMatchObject({ x: 10, y: 40 });
      expect(shown[1]).toMatchObject({ x: 23, y: 24 });
      expect([w.at(member), w.at(child)]).toEqual(shown);
    });

    it('undoes to where everything stood', () => {
      const w = world(shrink, via);
      w.dropIn(() => null);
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
    const shown = w.dropIn(() => [w.at(w.src), w.at(sibling)]);
    expect(shown).toEqual([box(30, 0, 70, 60), box(50, 40)]);
    expect([w.at(w.src), w.at(sibling)]).toEqual(shown);
  });
});

describe('what is dragged out of a container that shrinks', () => {
  it('stays under the pointer as the container it is still stored in moves, and is its only ghost', () => {
    const w = world(shrink, 'nodes', Math.PI / 2);
    const start = w.at(w.dragged);
    const [src, dragged, ghosts] = w.dropIn((ids) => [w.at(w.src), w.at(w.dragged), ids] as const);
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
    const shown = w.dropIn(() => w.at(w.src), { reflow });
    expect(shown.height).toBe(30);
    expect(calls).toContainEqual(['glide', w.src, true]);
    expect(calls).toContainEqual(['glide', sibling, false]);
    expect(calls).toContainEqual(['settle', w.dragged, true]);
  });
});

describe('a source container inside the one the drop goes to', () => {
  const down = (scene: { get(id: NodeId): { pose: RectPose } | undefined }, src: NodeId): LayoutStrategy<unknown> => ({
    ...into,
    reflowPoses: (_c: unknown, children: readonly LayoutChild<RectPose>[]) =>
      new Map(children.filter((c) => c.id === src).map((c) => [c.id, { ...c.pose, y: c.pose.y + 50 }])),
    commitDrop: (c: never, children: readonly LayoutChild<RectPose>[], d: never, t: never) => [
      ...into.commitDrop(c, children as never, d, t),
      ...children.filter((k) => k.id === src).map((k) =>
        ops.setPose<RectPose>({ id: k.id, from: scene.get(src)!.pose, to: { ...k.pose, y: k.pose.y + 50 }, label: 'Drop' })),
    ],
  }) as unknown as LayoutStrategy<unknown>;

  for (const via of ['nodes', 'dep'] as const) {
    it.each([['framed', RIGID_POSE_COMPOSITION], ['absolute', ABSOLUTE]] as const)(
      `shrinks where the drop moves it, what it holds along, laid out by its ${via} (%s)`, (kind, composition) => {
        const w = world(shrink, via, 0, composition);
        const framed = kind === 'framed';
        w.scene.move(w.src, w.dst);
        if (!framed) {
          w.scene.setPose(w.src, box(300, 300, 100, 60));
          w.scene.setPose(w.dragged, box(300, 300));
        }
        const sibling = w.scene.add({ kind: 'mark', layer: 'main', parent: w.src, data: {}, pose: framed ? box(50, 10) : box(350, 310) });
        w.layouts.set(w.dst, down(w.scene as never, w.src));
        const shown = w.dropIn(() => [w.at(w.src), w.at(sibling)], { to: { x: 350, y: 390 } });
        expect(shown).toMatchObject([box(300, 350, 100, 30), box(350, 360)]);
        expect([w.at(w.src), w.at(sibling)]).toEqual(shown);
        w.scene.undo();
        expect([w.at(w.src), w.at(sibling)]).toMatchObject([box(300, 300, 100, 60), box(350, 310)]);
      });
  }
});

describe('a drop into a container that closes up with its siblings', () => {
  for (const via of ['nodes', 'dep'] as const) {
    it.each([['framed', RIGID_POSE_COMPOSITION], ['absolute', ABSOLUTE]] as const)(
      `lands the child where that container ends up, laid out by its ${via} (%s)`, (_kind, composition) => {
        const w = world(each((p) => ({ ...p, x: p.x - 40 })), via, 0, composition);
        w.scene.move(w.dst, w.src);
        const shown = w.dropIn(() => w.at(w.dst));
        expect(shown).toMatchObject(box(260, 300, 100, 100));
        expect(w.at(w.dst)).toEqual(shown);
        expect(w.at(w.dragged)).toMatchObject({ x: 260, y: 300 });
      });
  }
});

describe('a child let go outside every container', () => {
  const out = { x: 800, y: 800 };
  const both: Depart = (c, children) => ({ ...shrink(c, children), ...each((p) => ({ ...p, x: p.x - 40 }))(c, children) });

  it.each(['nodes', 'dep'] as const)('shows and lands what its %s layout does as it leaves', (via) => {
    const w = world(both, via);
    const sibling = w.scene.add({ kind: 'mark', layer: 'main', parent: w.src, data: {}, pose: box(50, 10) });
    const shown = w.drop(() => [w.at(w.src), w.at(sibling)], { to: out });
    expect(shown).toMatchObject([box(0, 0, 100, 30), box(10, 10)]);
    expect(w.scene.get(w.dragged)!.parent).toBeNull();
    expect([w.at(w.src), w.at(sibling)]).toEqual(shown);
    w.scene.undo();
    expect([w.at(w.src), w.at(sibling)]).toEqual([box(0, 0, 100, 60), box(50, 10)]);
  });

  it.each(['nodes', 'dep'] as const)('shows none of it where its %s layout takes the child back', (via) => {
    const w = world(both, via);
    w.layouts.set(w.src, { ...leaving(both), releaseDrop: () => [] } as unknown as LayoutStrategy<unknown>);
    const shown = w.drop(() => w.at(w.src), { to: out });
    expect(shown).toEqual(box(0, 0, 100, 60));
    expect(w.scene.get(w.dragged)!.parent).toBe(w.src);
    expect(w.at(w.src)).toEqual(shown);
  });
});

describe('who writes what the container left behind does', () => {
  const both: Depart = (c, children) => ({ ...shrink(c, children), ...each((p) => ({ ...p, x: p.x - 40 }))(c, children) });

  it.each(['nodes', 'dep'] as const)('hands all of it to a host that keeps its document elsewhere (%s)', (via) => {
    const w = world(both, via);
    const sibling = w.scene.add({ kind: 'mark', layer: 'main', parent: w.src, data: {}, pose: box(50, 10) });
    const poses = new Map<string, unknown>();
    const shown = w.drop(() => [w.at(w.src), w.at(sibling)], {
      applyOps: (batch) => {
        const store = { setPose: (id: string, pose: unknown) => { poses.set(id, pose); }, setParent: () => {}, getNode: () => undefined, getParent: () => null, getChildren: () => [] };
        for (const op of batch) op.apply(store);
      },
    });
    expect([poses.get(w.src), poses.get(sibling)]).toMatchObject(shown);
    expect(w.at(w.src)).toEqual(box(0, 0, 100, 60));
  });

  it('applies it once where a host applies the ops to the scene', () => {
    const w = world(both, 'nodes');
    const sibling = w.scene.add({ kind: 'mark', layer: 'main', parent: w.src, data: {}, pose: box(50, 10) });
    const shown = w.dropIn(() => [w.at(w.src), w.at(sibling)], { applyOps: (batch, label) => w.scene.applyBatch(batch, label, sceneMutators(w.scene)) });
    expect(shown).toMatchObject([box(0, 0, 100, 30), box(10, 10)]);
    expect([w.at(w.src), w.at(sibling)]).toEqual(shown);
  });

  it('applies it once where the dep answers a copy of the layout the container declares', () => {
    const w = world(shrink, 'nodes');
    const shown = w.dropIn(() => w.at(w.src), { asDep: (layout) => ({ ...layout }) });
    expect(shown).toMatchObject(box(0, 0, 100, 30));
    expect(w.at(w.src)).toEqual(shown);
  });

  it('applies it once where an arrival handler runs departures itself', () => {
    const w = world(shrink, 'nodes');
    w.scene.setArrivalHandler((_joined, _changed, departed) =>
      new Map([...departed.keys()].map((id) => {
        const { pose } = w.scene.get(id)!;
        return [id, { ...pose, height: pose.height - 30 }];
      })));
    const shown = w.dropIn(() => w.at(w.src));
    expect(shown).toMatchObject(box(0, 0, 100, 30));
    expect(w.at(w.src)).toEqual(shown);
  });

  it('lands beside a locked child it leaves where it is', () => {
    const w = world(shrink, 'dep', 0, ABSOLUTE);
    const locked = w.scene.add({ kind: 'mark', layer: 'main', parent: w.src, data: {}, pose: box(50, 10) });
    w.scene.setLocked(locked, true);
    w.dropIn(() => null);
    expect([w.at(w.src), w.at(locked)]).toEqual([box(0, 0, 100, 30), box(50, 10)]);
  });
});

describe('a sibling locked during the drag that a layout moves', () => {
  const nudge = each((p) => ({ ...p, x: p.x - 40 }));
  const arriving = { ...into, arrive: (_c: unknown, children: readonly LayoutChild<RectPose>[]) =>
    ({ poses: new Map(children.map((c) => [c.id, { ...c.pose, x: c.pose.x + 5 }])) }) } as unknown as LayoutStrategy<unknown>;

  it.each([['the container left behind', 'src'], ['the container it goes to', 'dst']] as const)('refuses the release whole in %s', (_what, at) => {
    for (const transient of [false, true]) {
      const w = world(at === 'src' ? nudge : () => ({ poses: new Map() }), 'nodes');
      if (at === 'dst') w.layouts.set(w.dst, arriving);
      const sibling = w.scene.add({ kind: 'mark', layer: 'main', parent: w[at], data: {}, pose: box(50, 10) });
      const ended: boolean[] = [];
      let before = '';
      const read = () => JSON.stringify([...w.scene.nodes.values()].map((n) => [n.id, n.parent, n.pose]));
      w.drop(() => null, {
        during: () => { w.scene.setLocked(sibling, true); before = read(); },
        params: { transient, onRunEnd: (committed: boolean) => ended.push(committed) },
      });
      expect(read()).toBe(before);
      expect(ended).toEqual([false]);
    }
  });
});
