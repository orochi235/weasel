/** What a dropped root carries lands where the drag showed it, whatever frame, layer and plane each part is stored on. */
import { describe, expect, it } from 'vitest';
import { carryPose, invertPlane, type NodeId, type RectPose } from '@weasel-js/core';
import {
  createScene, RECT_POSE_DESCRIPTOR, RIGID_POSE_COMPOSITION, scenePoseFrame, unionOfChildren,
  type ContainerBounds, type LayoutStrategy, type MoveBehavior, type ReflowTransition,
} from '@weasel-js/core/engine';
import { expectSamePoseForTests as expectSamePose } from '@weasel-js/core/test-seams';
import * as ops from '@weasel-js/core/ops';
import type { BindingOptions, InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { moveAction } from './action';
import { snapToContainer } from './behaviors/snapToContainer';

type Layer = 'main' | 'far' | 'top';
const PLANES: Record<Layer, { scale: { x: number; y: number }; offset: { x: number; y: number } } | null> = {
  main: null,
  far: { scale: { x: 0.5, y: 0.5 }, offset: { x: 7, y: 0 } },
  top: { scale: { x: 2, y: 2 }, offset: { x: 0, y: 3 } },
};
const VIEW = { get: () => null, planeOf: (layer: Layer) => PLANES[layer] };
const at = (x: number, y: number, size = 10): RectPose => ({ x, y, width: size, height: size });

function world() {
  const scene = createScene<object, Layer, RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'far' }, { id: 'top' }], composition: RIGID_POSE_COMPOSITION,
  });
  const add = (kind: 'group' | 'mark', layer: Layer, pose: RectPose, parent?: NodeId): NodeId =>
    scene.add({ kind, layer, data: {}, pose, ...(parent === undefined ? {} : { parent }) } as never);
  const envelope = (layer: Layer, parent?: NodeId): NodeId => scene.add({
    kind: 'group', layer, data: {}, pose: at(0, 0), dependsOn: 'children', derivePose: unionOfChildren,
    ...(parent === undefined ? {} : { parent }),
  } as never);
  /** Where `id` is seen: its world pose, out of its layer's plane. */
  const seen = (id: NodeId): RectPose => carryPose(
    RECT_POSE_DESCRIPTOR as never, scenePoseFrame(scene as never).world(id), invertPlane(PLANES[scene.get(id)!.layer]),
  ) as RectPose;
  /** Where `id` is seen on `on`. */
  const placeOn = (on: NodeId, id: NodeId): RectPose => RIGID_POSE_COMPOSITION.decompose(seen(on), seen(id)) as RectPose;
  return { scene, add, envelope, seen, placeOn };
}
type World = ReturnType<typeof world>;

/** Drags `id` by `(dx, dy)`, reads `shown` off the last preview, then drops. */
function drop<T>({ scene }: World, id: NodeId, [dx, dy]: [number, number], shown: () => T, deps: object, params: object = {}, { ids = [id], behaviors = [] }: { ids?: NodeId[]; behaviors?: MoveBehavior<RectPose>[] } = {}): T {
  const base = {
    world: { x: 5, y: 5 }, screen: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { operands: { get: () => ids }, scene, view: VIEW, ...deps },
  };
  const drag = { start: { x: 5, y: 5 }, current: { x: 5 + dx, y: 5 + dy }, delta: { x: dx, y: dy } };
  const moved = { ...base, world: drag.current, drag } as unknown as InvocationCtx;
  const handle = (moveAction.invoker as OngoingInvoker).start(base as unknown as InvocationCtx, { params, behaviors } as BindingOptions);
  if (!handle) throw new Error('the drag did not start');
  handle.onMove!(moved);
  const read = shown();
  handle.onEnd!(moved, 'commit');
  return read;
}
const onto = (id: NodeId) => ({ nodeAtPoint: () => id });

/** Lands what is dropped at the container's corner. */
const corner = {
  snap: { pickTarget: (targets: unknown[]) => targets[0] ?? null },
  childPoses: () => new Map(),
  getDropTargets: (c: { bounds: ContainerBounds }, _k: unknown, { members: [d] }: { members: readonly { pose: RectPose }[] }) => {
    const pose = { x: c.bounds.x, y: c.bounds.y, width: d.pose.width, height: d.pose.height };
    return [{ pose, origin: { x: pose.x, y: pose.y } }];
  },
  reflowPoses: () => new Map(),
  commitDrop: (_c: unknown, _k: unknown, { members: [d] }: { members: readonly { id: string; originPose: RectPose }[] }, t: { pose: RectPose }) =>
    [ops.setPose<RectPose>({ id: d.id, from: d.originPose, to: t.pose, label: 'Drop' })],
} as unknown as LayoutStrategy<unknown>;
const laidOut = (id: NodeId, reflow?: ReflowTransition<unknown>) =>
  ({ layout: { getLayout: (c: string) => (c === id ? corner : null), ...(reflow ? { reflow } : {}) } });

/** Shows `id` at `pose` as a reflow still gliding it would. */
function gliding({ scene }: World, id: NodeId, pose: RectPose): ReflowTransition<unknown> {
  const held = scene.overrides.hold();
  held.set([[id, pose]]);
  return {
    glide: () => {}, settle: () => { held.set([]); }, stop: () => { held.set([]); },
    poseOf: (n) => (n === id ? pose : undefined),
  };
}

describe('what a dropped root carries', () => {
  for (const turn of [0, Math.PI / 6]) {
    it(`keeps a member on a higher layer where it was shown, reparented on one layer (turned ${turn.toFixed(2)})`, () => {
      const w = world();
      const target = w.add('group', 'main', { x: 40, y: 10, width: 100, height: 100, rotation: turn });
      const group = w.envelope('main');
      const near = w.add('mark', 'main', at(0, 0), group);
      const far = w.add('mark', 'far', at(20, 5), group);
      const shown = drop(w, group, [50, 20], () => [w.seen(near), w.seen(far)], onto(target), { reparentOnDrop: 'top' });
      expect(w.scene.get(group)!.parent).toBe(target);
      expect(w.scene.get(far)!.layer).toBe('far');
      expectSamePose(w.seen(near), shown[0]);
      expectSamePose(w.seen(far), shown[1]);
    });
  }

  it('keeps a frame\'s child on a third layer where it was shown, dropped on another layer', () => {
    const w = world();
    const target = w.add('group', 'far', at(40, 10, 100));
    const frame = w.add('group', 'main', at(0, 0, 30));
    const own = w.add('mark', 'main', at(4, 4), frame);
    const third = w.add('mark', 'top', at(20, 5), frame);
    const under = w.add('group', 'top', at(30, 30, 20), frame);
    const deep = w.add('mark', 'top', at(2, 6), under);
    const ids = [own, third, under, deep];
    const shown = drop(w, frame, [50, 20], () => ids.map(w.seen), onto(target), { reparentOnDrop: 'top' });
    expect(w.scene.get(third)!.layer).toBe('far');
    ids.forEach((id, i) => expectSamePose(w.seen(id), shown[i]));
  });

  it('keeps a member on another plane on its group, dropped from one turned frame into a turned layout', () => {
    const w = world();
    const box = w.add('group', 'main', { x: 100, y: 100, width: 50, height: 200, rotation: Math.PI / 2 });
    const from = w.add('group', 'main', { x: -30, y: 0, width: 80, height: 80, rotation: Math.PI / 6 });
    const group = w.envelope('main', from);
    const near = w.add('mark', 'main', at(30, 40), group);
    const beside = w.add('mark', 'main', at(45, 40), group);
    const far = w.add('mark', 'far', at(20, 30), group);
    const shown = drop(w, group, [85, 155], () => [w.placeOn(near, beside), w.placeOn(near, far)], laidOut(box));
    expect(w.scene.get(group)!.parent).toBe(box);
    expect(w.seen(near).rotation).toBeCloseTo(Math.PI / 2);
    expectSamePose(w.placeOn(near, beside), shown[0]);
    expectSamePose(w.placeOn(near, far), shown[1]);
  });

  it('keeps a member caught gliding where it was shown on its group', () => {
    for (const into of ['layout', 'reparent'] as const) {
      const w = world();
      const box = w.add('group', 'main', at(100, 100, 50));
      const group = w.envelope('main');
      const still = w.add('mark', 'main', at(0, 0), group);
      const caught = w.add('mark', 'main', at(30, 0), group);
      const reflow = gliding(w, caught, at(22, 6));
      const deps = into === 'layout' ? laidOut(box, reflow) : { ...onto(box), layout: { getLayout: () => null, reflow } };
      const shown = drop(w, group, [110, 115], () => w.placeOn(still, caught), deps, into === 'layout' ? {} : { reparentOnDrop: 'top' });
      expect(shown, into).toMatchObject({ x: 22, y: 6 });
      expect(w.scene.get(group)!.parent, into).toBe(box);
      expectSamePose(w.placeOn(still, caught), shown);
    }
  });
});

it('lands a node a snap has no slot for where it was shown, in a container on another plane', () => {
  const w = world();
  const target = w.add('group', 'far', at(40, 10, 100));
  const first = w.add('mark', 'main', at(0, 0));
  const second = w.add('mark', 'main', at(30, 0));
  const snap = snapToContainer<RectPose>({
    dwellMs: 0, isInstant: () => true, findTarget: (id) => (id === first ? { parentId: target, slotPose: at(50, 20, 5) } : null),
  });
  const shown = drop(w, first, [50, 20], () => w.seen(second), {}, {}, { ids: [first, second], behaviors: [snap] });
  expect(w.scene.get(second)).toMatchObject({ parent: target, layer: 'far' });
  expectSamePose(w.seen(second), shown);
});
