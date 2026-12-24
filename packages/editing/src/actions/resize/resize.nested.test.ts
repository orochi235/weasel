/**
 * A resize that writes a frame and nodes stored inside it, at any depth: each
 * is stored against the pose its frame ends at, so everything draws where the
 * box puts it, or stays where it drew, in every preview and in the commit.
 */
import { describe, expect, it } from 'vitest';
import { snapToPitch } from '@weasel-js/geom';
import type { InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { createScene, defaultCommitAdapter, OUTPUT_GRID_KEY, quantizeSize, scenePoseFrame, unionOfChildren } from '@weasel-js/core/engine';
import type { QuantizeRule } from '@weasel-js/core/engine';
import { asNodeId, type Bounds, type NodeId, type RectPose, type Scene } from '@weasel-js/core';
import { resizeAction } from './action';
import { resizeSelectionOps } from './replay';

type S = Scene<unknown, string, unknown>;
const OUTER = asNodeId('outer');
const INNER = asNodeId('inner');
const KID = asNodeId('kid');
const START = { x: 100, y: 100 };
const MAX = { x: 'max', y: 'max' } as const;

const NEAREST: QuantizeRule<object, RectPose> = {
  stored: ({ pose }, grid, anchor) => ({
    pose: quantizeSize(pose, snapToPitch(pose.width, grid.pitch), snapToPitch(pose.height, grid.pitch), anchor),
  }),
};

/** A 200 × 100 frame at (100, 100), a frame at (120, 120) in it, and a leaf at (130, 130) in that. */
function makeScene(pitch?: number): S {
  const scene = createScene<object, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    ...(pitch ? { quantize: NEAREST, doc: { [OUTPUT_GRID_KEY]: { pitch, origin: { x: 0, y: 0 } } } } : {}),
  });
  scene.add({ id: OUTER, kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 100, width: 200, height: 100 } });
  scene.add({ id: INNER, kind: 'group', layer: 'main', parent: OUTER, data: {}, pose: { x: 20, y: 20, width: 100, height: 50 } });
  scene.add({ id: KID, kind: 'mark', layer: 'main', parent: INNER, data: {}, pose: { x: 10, y: 10, width: 20, height: 20 } });
  return scene as unknown as S;
}

const world = (scene: S, id: NodeId) => scenePoseFrame(scene).world(id) as RectPose;

/** Drags the top-left handle through `points`, calling `each` after every move and after the release. */
function drag(scene: S, ids: NodeId[], points: { x: number; y: number }[], each: () => void, deps: object = {}) {
  const ctx = (at: { x: number; y: number }) => ({
    world: at, screen: at,
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { operands: { get: () => ids }, scene, ...deps },
    drag: {
      start: START, current: at, delta: { x: at.x - START.x, y: at.y - START.y },
      affordance: { kind: 'handle:top-left', targetIds: ids, anchor: MAX },
    },
  }) as unknown as InvocationCtx;
  const handle = (resizeAction.invoker as OngoingInvoker).start(ctx(START), undefined) as OngoingHandle;
  for (const p of points) {
    handle.onMove!(ctx(p));
    each();
  }
  handle.onEnd!(ctx(points.at(-1)!), 'commit');
  each();
}

function expectAt(actual: RectPose, expected: Bounds) {
  for (const k of ['x', 'y', 'width', 'height'] as const) expect(actual[k], k).toBeCloseTo(expected[k], 9);
}

describe('resizing a frame and a frame inside it', () => {
  for (const pitch of [undefined, 7]) {
    it(`leaves the inner frame's contents where they drew, move after move${pitch ? ', on an output grid' : ''}`, () => {
      const scene = makeScene(pitch);
      const at = world(scene, KID);
      drag(scene, [OUTER, INNER], [{ x: 40, y: 60 }, { x: -20, y: 10 }, { x: 150, y: 130 }], () => expectAt(world(scene, KID), at));
    });
  }

  it('leaves them there when the resize is replayed by command', () => {
    const scene = makeScene();
    const at = world(scene, KID);
    const ops = resizeSelectionOps(scene, [OUTER, INNER], MAX, { x: -0.5, y: -0.2, width: 1.5, height: 1.2 }, {}, 'Scale');
    scene.applyBatch(ops, 'Scale', defaultCommitAdapter(scene));
    expectAt(world(scene, INNER), { x: 30, y: 104, width: 150, height: 60 });
    expectAt(world(scene, KID), at);
  });

  it('scales a leaf written with both of them as a member of the box', () => {
    const scene = makeScene();
    // 200 × 100 holding (300, 200), so x' = 300 + (x - 300) · 1.5.
    drag(scene, [OUTER, INNER, KID], [{ x: 20, y: 20 }, { x: 0, y: 100 }], () => {});
    expectAt(world(scene, OUTER), { x: 0, y: 100, width: 300, height: 100 });
    expectAt(world(scene, INNER), { x: 30, y: 120, width: 150, height: 50 });
    expectAt(world(scene, KID), { x: 45, y: 130, width: 30, height: 20 });
  });
});

it('tells the constraints the box a child reaching past its frame landed in, on an output grid', () => {
  const scene = makeScene(7);
  scene.setPose(INNER, { x: 20, y: 20, width: 300, height: 50 });
  let current: Bounds | undefined;
  const watch = { onEnd: (ctx: { current: Map<string, Bounds> }) => { current = ctx.current.get(OUTER); } };
  drag(scene, [OUTER, INNER], [{ x: 63, y: 100 }, { x: 41, y: 100 }], () => {}, {
    resizePolicy: { constraints: [watch], expandIds: (ids: string[]) => ids },
  });
  const outer = world(scene, OUTER);
  const inner = world(scene, INNER);
  expect(inner.x + inner.width).toBeGreaterThan(outer.x + outer.width);
  expect(current!.x).toBeCloseTo(outer.x, 6);
  expect(current!.x + current!.width).toBeCloseTo(inner.x + inner.width, 6);
});

it('leaves written descendants where they previewed when the projection normalizes a flipped frame', () => {
  const scene = makeScene();
  const geometryProjection = { transform: (node: { id?: string }) => (node.id === OUTER ? { mirrored: true } : null) };
  const seen: RectPose[][] = [];
  drag(scene, [OUTER, INNER, KID], [{ x: 400, y: 100 }], () => seen.push([INNER, KID].map((id) => world(scene, id))), { geometryProjection });
  expect(scene.get(OUTER)!.pose).toMatchObject({ x: 300, y: 100, width: 100, height: 100 });
  const [previewed, committed] = seen;
  previewed!.forEach((p, i) => expectAt(committed![i]!, p));
  expect(previewed![0]!.width).toBeCloseTo(-50, 9);
});

it('resizes a source stored in the frame of another source of the same derived node', () => {
  const scene = makeScene();
  const derived = asNodeId('derived');
  scene.add({
    id: derived, kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 0, height: 0 },
    dependsOn: [OUTER, INNER], derivePose: unionOfChildren,
  });
  drag(scene, [derived], [{ x: 0, y: 100 }], () => {});
  expectAt(world(scene, OUTER), { x: 0, y: 100, width: 300, height: 100 });
  expectAt(world(scene, INNER), { x: 30, y: 120, width: 150, height: 50 });
});
