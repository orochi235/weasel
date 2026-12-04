/**
 * Resizing a multi-selection that holds a rotated member. The handles sit on
 * the union of what is drawn, and a turned member's own axes are not the axes
 * the drag scales.
 */
import { describe, it } from 'vitest';
import { createScene } from '@weasel-js/core/engine';
import { asNodeId, type NodeId, type RectPose, type Scene } from '@weasel-js/core';
import { expectSamePoseForTests as expectSamePose } from '@weasel-js/core/test-seams';
import type { InvocationCtx } from '@weasel-js/routing';
import { resizeAction } from './action';

const U = asNodeId('upright');
const T = asNodeId('turned');

function makeScene(): Scene<unknown, string, unknown> {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: U, kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 100 } });
  // A quarter turn about (120, 50): drawn 20 wide and 40 tall, x 110 to 130.
  scene.add({ id: T, kind: 'mark', layer: 'main', data: {}, pose: { x: 100, y: 40, width: 40, height: 20, rotation: Math.PI / 2 } });
  return scene as unknown as Scene<unknown, string, unknown>;
}

// The bottom-right handle of the drawn union, (0, 0) to (130, 100).
const START = { x: 130, y: 100 };

function ctxAt(scene: Scene<unknown, string, unknown>, at: { x: number; y: number }): InvocationCtx {
  return {
    world: at,
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { operands: { get: () => [U, T] as NodeId[] }, scene },
    drag: {
      start: START,
      current: at,
      delta: { x: at.x - START.x, y: at.y - START.y },
      affordance: { kind: 'handle:bottom-right', targetIds: [U, T], anchor: { x: 'min', y: 'min' } },
    },
  } as unknown as InvocationCtx;
}

describe('resizeAction on a multi-selection with a rotated member', () => {
  it('stretches the turned member along the axis it is drawn on, and keeps the corner under the pointer', () => {
    const scene = makeScene();
    const invoker = resizeAction.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = invoker.start(ctxAt(scene, START), undefined);
    // Twice as wide: the drawn union goes from 130 to 260.
    const to = { x: 260, y: 100 };
    handle.onMove!(ctxAt(scene, to));
    handle.onEnd!(ctxAt(scene, to), 'commit');

    expectSamePose(scene.get(U)!.pose as RectPose, { x: 0, y: 0, width: 200, height: 100 });
    // Drawn 40 wide now: its stored height is the horizontal extent. Its
    // right edge, 240 + 20, is where the pointer is.
    expectSamePose(scene.get(T)!.pose as RectPose, { x: 220, y: 30, width: 40, height: 40, rotation: Math.PI / 2 });
  });
});

describe('resizeAction on a selection holding an id no longer in the scene', () => {
  it('resizes the one that is left as a lone target, turned with it', () => {
    const resize = (ids: NodeId[]): RectPose => {
      const scene = makeScene();
      // T drawn from (110, 30) to (130, 70); its own right edge is drawn at the bottom, y 70.
      const from = { x: 120, y: 70 };
      const ctx = (at: { x: number; y: number }) => ({
        ...ctxAt(scene, at),
        deps: { operands: { get: () => ids }, scene },
        drag: { start: from, current: at, delta: { x: at.x - from.x, y: at.y - from.y }, affordance: { kind: 'handle:right', targetIds: ids, anchor: { x: 'min', y: 'free' } } },
      }) as unknown as InvocationCtx;
      const invoker = resizeAction.invoker!;
      if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
      const handle = invoker.start(ctx(from), undefined);
      handle.onMove!(ctx({ x: 120, y: 90 }));
      handle.onEnd!(ctx({ x: 120, y: 90 }), 'commit');
      return scene.get(T)!.pose as RectPose;
    };
    expectSamePose(resize([T, asNodeId('gone')]), resize([T]));
  });
});

describe('resizeAction on a group holding a rotated member', () => {
  it('resizes the union of what is drawn, as the same members selected together do', () => {
    const resize = (ids: NodeId[], expand: (ids: string[]) => string[]): Record<string, RectPose> => {
      const scene = makeScene();
      const ctx = (at: { x: number; y: number }) => ({
        ...ctxAt(scene, at),
        deps: { operands: { get: () => ids }, scene, resizePolicy: { constraints: [], expandIds: expand } },
      }) as unknown as InvocationCtx;
      const invoker = resizeAction.invoker!;
      if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
      const handle = invoker.start(ctx(START), undefined);
      handle.onMove!(ctx({ x: 260, y: 100 }));
      handle.onEnd!(ctx({ x: 260, y: 100 }), 'commit');
      return { u: scene.get(U)!.pose as RectPose, t: scene.get(T)!.pose as RectPose };
    };
    const grouped = resize([U], () => [U, T]);
    const selected = resize([U, T], (ids) => ids);
    expectSamePose(grouped.u, selected.u);
    expectSamePose(grouped.t, selected.t);
  });
});
