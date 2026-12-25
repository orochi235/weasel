/**
 * A node's `data.minSize` is a floor no resize goes under, whatever the
 * resize policy's constraints are.
 */
import { describe, it, expect } from 'vitest';
import { createScene, defaultCommitAdapter } from '@weasel-js/core/engine';
import { asNodeId, type NodeId, type RectPose, type Scene } from '@weasel-js/core';
import { expectSamePoseForTests as expectSamePose } from '@weasel-js/core/test-seams';
import type { InvocationCtx, ResizeAnchor } from '@weasel-js/routing';
import { resizeAction } from './action';
import { resizeSelectionOps } from './replay';
import { clampMinSize } from './behaviors/clampMinSize';

const A = asNodeId('a');
const B = asNodeId('b');
const MIN = { width: 48, height: 48 };
const BOTTOM_RIGHT: ResizeAnchor = { x: 'min', y: 'min' };
const TOP_LEFT: ResizeAnchor = { x: 'max', y: 'max' };

function makeScene(a: { pose?: RectPose; minSize?: Partial<typeof MIN> } = {}): Scene<unknown, string, unknown> {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const pose = a.pose ?? { x: 0, y: 0, width: 100, height: 100 };
  scene.add({ id: A, kind: 'mark', layer: 'main', data: { minSize: a.minSize ?? MIN }, pose });
  scene.add({ id: B, kind: 'mark', layer: 'main', data: {}, pose: { x: 100, y: 0, width: 100, height: 100 } });
  return scene as unknown as Scene<unknown, string, unknown>;
}

function drag(
  scene: Scene<unknown, string, unknown>,
  ids: NodeId[],
  anchor: ResizeAnchor,
  from: { x: number; y: number },
  to: { x: number; y: number },
  resizePolicy?: unknown,
  shift = false,
): void {
  const ctx = (at: { x: number; y: number }) => ({
    world: at,
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift },
    deps: { operands: { get: () => ids }, scene, ...(resizePolicy ? { resizePolicy } : {}) },
    drag: {
      start: from,
      current: at,
      delta: { x: at.x - from.x, y: at.y - from.y },
      affordance: { kind: 'handle:corner', targetIds: ids, anchor },
    },
  }) as unknown as InvocationCtx;
  const invoker = resizeAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(ctx(from), undefined);
  handle.onMove!(ctx(to));
  handle.onEnd!(ctx(to), 'commit');
}

describe('resize — a node\'s minimum size', () => {
  it('stops the dragged corner at the minimum', () => {
    const scene = makeScene();
    drag(scene, [A], BOTTOM_RIGHT, { x: 100, y: 100 }, { x: 10, y: 10 });
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 0, y: 0, width: 48, height: 48 });
  });

  it('keeps the far edges where they were when the near corner is dragged', () => {
    const scene = makeScene();
    drag(scene, [A], TOP_LEFT, { x: 0, y: 0 }, { x: 90, y: 90 });
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 52, y: 52, width: 48, height: 48 });
  });

  it('will not turn the node inside out past its anchor', () => {
    const scene = makeScene();
    drag(scene, [A], BOTTOM_RIGHT, { x: 100, y: 100 }, { x: -60, y: -60 });
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 0, y: 0, width: 48, height: 48 });
  });

  it('holds with a resize policy that names no constraints', () => {
    const scene = makeScene();
    const policy = { constraints: [], expandIds: (ids: string[]) => ids };
    drag(scene, [A], BOTTOM_RIGHT, { x: 100, y: 100 }, { x: 10, y: 10 }, policy);
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 0, y: 0, width: 48, height: 48 });
  });

  it('stops a multi-selection where its smallest-allowed member reaches its minimum', () => {
    const scene = makeScene();
    // The union is 200 × 100; A, half its width, can go to 48 of 100.
    drag(scene, [A, B], BOTTOM_RIGHT, { x: 200, y: 100 }, { x: 20, y: 10 });
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 0, y: 0, width: 48, height: 48 });
    expectSamePose(scene.get(B)!.pose as RectPose, { x: 48, y: 0, width: 48, height: 48 });
  });

  it('holds a resize replayed without a pointer', () => {
    const scene = makeScene();
    const ops = resizeSelectionOps(scene, [A], BOTTOM_RIGHT, { x: 0, y: 0, width: 0.1, height: 0.1 }, {}, 'Scale');
    scene.applyBatch(ops, 'Scale', defaultCommitAdapter(scene));
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 0, y: 0, width: 48, height: 48 });
  });

  it('leaves a node with no minimum free to shrink', () => {
    const scene = makeScene();
    drag(scene, [B], BOTTOM_RIGHT, { x: 200, y: 100 }, { x: 110, y: 10 });
    expectSamePose(scene.get(B)!.pose as RectPose, { x: 100, y: 0, width: 10, height: 10 });
  });

  it('reads nothing from data whose minimum is not a size', () => {
    const scene = makeScene();
    scene.update(B, { data: { minSize: { width: 'wide' } } });
    drag(scene, [B], BOTTOM_RIGHT, { x: 200, y: 100 }, { x: 110, y: 10 });
    expect((scene.get(B)!.pose as RectPose).width).toBeCloseTo(10);
  });

  it('lets an axis with no minimum of its own flip through its anchor', () => {
    const scene = makeScene({ minSize: { height: 20 } });
    drag(scene, [A], { x: 'min', y: 'free' }, { x: 100, y: 50 }, { x: -50, y: 50 });
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 0, y: 0, width: -50, height: 100 });
  });

  it('keeps a flipped lone node flipped, held to the minimum by its size', () => {
    const scene = makeScene({ pose: { x: 100, y: 0, width: -50, height: 100 } });
    // The east handle of a box flipped on x sits at its x + width, 50; anchored there at 'min' is x = 100.
    drag(scene, [A], { x: 'min', y: 'free' }, { x: 50, y: 50 }, { x: 51, y: 50 });
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 100, y: 0, width: -49, height: 100 });
    drag(scene, [A], { x: 'min', y: 'free' }, { x: 51, y: 50 }, { x: 95, y: 50 });
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 100, y: 0, width: -48, height: 100 });
  });

  it('holds a flipped member of a shared box to its minimum as it holds an unflipped one', () => {
    const scene = makeScene({ pose: { x: 100, y: 0, width: -100, height: 100 } });
    drag(scene, [A, B], BOTTOM_RIGHT, { x: 200, y: 100 }, { x: 20, y: 10 });
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 48, y: 0, width: -48, height: 48 });
  });

  it('keeps the aspect Shift holds on an edge handle, with both axes at least the minimum', () => {
    const scene = makeScene({ minSize: { width: 50, height: 50 } });
    drag(scene, [A], { x: 'free', y: 'min' }, { x: 50, y: 100 }, { x: 50, y: 20 }, undefined, true);
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 25, y: 0, width: 50, height: 50 });
  });

  it('holds the free axis Shift drives to its minimum', () => {
    const scene = makeScene({ minSize: { width: 150 }, pose: { x: 0, y: 0, width: 200, height: 100 } });
    drag(scene, [A], { x: 'free', y: 'min' }, { x: 100, y: 100 }, { x: 100, y: 40 }, undefined, true);
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 25, y: 0, width: 150, height: 75 });
  });

  it('grows a free axis a constraint left under its minimum while Shift holds the aspect', () => {
    const scene = makeScene({ minSize: { width: 0, height: 60 } });
    const squash = { onMove: (_: unknown, { pose }: { pose: RectPose }) => ({ pose: { ...pose, y: 35, height: 30 } }) };
    const policy = { constraints: [squash], expandIds: (ids: string[]) => ids };
    drag(scene, [A], { x: 'min', y: 'free' }, { x: 100, y: 50 }, { x: 80, y: 50 }, policy, true);
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 0, y: 10, width: 80, height: 80 });
  });

  it('keeps the aspect Shift holds through a clampMinSize policy constraint', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: A, kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 50 } });
    const policy = { constraints: [clampMinSize({ minWidth: 40, minHeight: 0 })], expandIds: (ids: string[]) => ids };
    drag(scene as unknown as Scene<unknown, string, unknown>, [A], BOTTOM_RIGHT, { x: 100, y: 50 }, { x: 20, y: 10 }, policy, true);
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 0, y: 0, width: 40, height: 20 });
  });

  it('keeps the aspect Shift holds on a corner, with both axes at least the minimum', () => {
    const scene = makeScene({ minSize: { width: 50, height: 50 }, pose: { x: 0, y: 0, width: 100, height: 200 } });
    drag(scene, [A], BOTTOM_RIGHT, { x: 100, y: 200 }, { x: 20, y: 40 }, undefined, true);
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 0, y: 0, width: 50, height: 100 });
  });
});

describe('resize — a node collapsed flat', () => {
  it('reopens from its handle', () => {
    const scene = makeScene({ pose: { x: 50, y: 0, width: 0, height: 100 }, minSize: { width: 0, height: 0 } });
    drag(scene, [A], { x: 'min', y: 'free' }, { x: 50, y: 50 }, { x: 80, y: 50 });
    expectSamePose(scene.get(A)!.pose as RectPose, { x: 50, y: 0, width: 30, height: 100 });
  });
});

describe('resize — a turned member\'s minimum in a shared box', () => {
  // A 100 × 50 rect turned 90° draws 50 wide and 100 tall, over x 25..75 and y -25..75; B fills x 100..200.
  // The shared box is x 25..200 (175) by y -25..100 (125).
  function turnedScene(minSize: { width: number; height: number }) {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: A, kind: 'mark', layer: 'main', data: { minSize }, pose: { x: 0, y: 0, width: 100, height: 50, rotation: Math.PI / 2 } });
    scene.add({ id: B, kind: 'mark', layer: 'main', data: {}, pose: { x: 100, y: 0, width: 100, height: 100 } });
    return scene as unknown as Scene<unknown, string, unknown>;
  }
  const own = (scene: Scene<unknown, string, unknown>) => scene.get(A)!.pose as RectPose;

  it('lets a horizontal edge drag shrink what is its own height, its width floor untouched', () => {
    const scene = turnedScene({ width: 100, height: 0 });
    drag(scene, [A, B], { x: 'min', y: 'free' }, { x: 200, y: 50 }, { x: 112.5, y: 50 });
    expect(own(scene).width).toBeCloseTo(100);
    expect(own(scene).height).toBeCloseTo(25);
  });

  it('stops a vertical edge drag where its own width reaches the floor', () => {
    const scene = turnedScene({ width: 80, height: 0 });
    drag(scene, [A, B], { x: 'free', y: 'min' }, { x: 100, y: 100 }, { x: 100, y: 37.5 });
    expect(own(scene).width).toBeCloseTo(80);
    expect(own(scene).height).toBeCloseTo(50);
  });

  it('stops a free corner where the line toward the asked box first meets the floor', () => {
    const scene = turnedScene({ width: 80, height: 0 });
    // Asked at half the box; the member's own width follows the box's height, so it stops at 0.8 on both.
    drag(scene, [A, B], BOTTOM_RIGHT, { x: 200, y: 100 }, { x: 112.5, y: 37.5 });
    expect(own(scene).width).toBeCloseTo(80);
    expect(own(scene).height).toBeCloseTo(40);
  });
});
