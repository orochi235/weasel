/** A lone node whose ink reaches past its box unevenly turns about the center of what it draws, where the pointer's angle is read. */
import { describe, expect, it } from 'vitest';
import type { InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { createScene, type DrawnBoxes } from '@weasel-js/core/engine';
import type { RectPose } from '@weasel-js/core';
import { rotateAction } from './action';

type Pose = RectPose & { rotation?: number };

/** Ink reaching 40 past the right edge only: an arrowhead on one end. */
const arrowInk = (): DrawnBoxes => {
  const box = (pose: unknown) => {
    const p = pose as Pose;
    return { x: p.x, y: p.y, width: p.width + 40, height: p.height };
  };
  return { framed: (_id, pose) => box(pose), aabb: (_id, pose) => box(pose), extents: () => ({ left: 0, top: 0, right: 40, bottom: 0 }) };
};

describe('rotating one node with uneven ink', () => {
  it('turns it about the center of its drawn box', () => {
    const scene = createScene<object, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 20, height: 20, rotation: 0 } });
    const at = (x: number, y: number) => ({
      world: { x, y }, screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      drag: { start: { x: 60, y: 10 }, current: { x, y }, delta: { x: x - 60, y: y - 10 } },
      deps: { operands: { get: () => [a], set: () => {} }, scene, drawnBoxes: arrowInk },
    }) as unknown as InvocationCtx;
    const handle = (rotateAction.invoker as OngoingInvoker).start(at(60, 10), undefined);
    // A quarter turn about (30, 10), the drawn box's center.
    handle.onMove!(at(30, 40));
    handle.onEnd!(at(30, 40), 'commit');
    const pose = scene.get(a)!.pose;
    expect(pose.rotation).toBeCloseTo(Math.PI / 2, 9);
    expect(pose.x).toBeCloseTo(20, 9);
    expect(pose.y).toBeCloseTo(-20, 9);
  });
});
