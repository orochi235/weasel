import { createScene } from '@weasel-js/core';
import type { InvocationCtx } from '@weasel-js/routing';
import { expect, it } from 'vitest';
import { moveBoxesAction } from './move';

const TRAVEL = { x: 15, y: 0 };
const end = { drag: { start: { x: 0, y: 0 }, current: TRAVEL, delta: TRAVEL } } as InvocationCtx;

/** A box at (10, 20) in a group turned a quarter turn, with a drag of it held 15 to the right. */
function held() {
  const scene = createScene({ systemLayers: [{ id: 'boxes' }] });
  const groupPose = { x: 100, y: 100, width: 80, height: 80, rotation: Math.PI / 2 };
  const group = scene.add({ kind: 'group', layer: 'boxes', data: {}, pose: groupPose });
  const box = scene.add({
    kind: 'mark', layer: 'boxes', parent: group, data: {},
    pose: { x: 10, y: 20, width: 20, height: 20 },
  });
  const invoker = moveBoxesAction.invoker;
  if (invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing move');
  const handle = invoker.start({ deps: { scene, operands: { get: () => [box] } } } as unknown as InvocationCtx);
  handle.onMove!(end);
  return { scene, group, groupPose, box, handle };
}

it('previews and commits horizontal pointer travel inside a turned group', () => {
  const { scene, box, handle } = held();
  expect(handle.previewPose!(box)).toMatchObject({ y: 5 });
  expect(scene.get(box)!.pose.y).toBe(20);
  handle.onEnd!(end, 'commit');
  expect(scene.get(box)!.pose).toMatchObject({ y: 5 });
});

it('follows the pointer in a group turned mid-drag', () => {
  const { scene, group, groupPose, box, handle } = held();
  scene.setPose(group, { ...groupPose, rotation: 0 });
  expect(handle.previewPose!(box)).toMatchObject({ x: 25, y: 20 });
  handle.onEnd!(end, 'commit');
  expect(scene.get(box)!.pose).toMatchObject({ x: 25, y: 20 });
});

it.each<[string, (drag: ReturnType<typeof held>) => void]>([
  ['the box is locked', ({ scene, box }) => scene.setLocked(box, true)],
  ['its group is locked', ({ scene, group }) => scene.setLocked(group, true)],
  ['its group is hidden', ({ scene, group }) => scene.setHidden(group, true)],
  ['the box is removed', ({ scene, box }) => { scene.remove(box); }],
])('stops previewing and writes nothing once %s mid-drag', (_, change) => {
  const drag = held();
  const { scene, box, handle } = drag;
  change(drag);
  const before = scene.historyIndex();
  expect(handle.previewIds!()).toEqual([]);
  expect(handle.previewPose!(box)).toBeNull();
  handle.onEnd!(end, 'commit');
  expect(scene.historyIndex()).toBe(before);
  expect(scene.get(box)?.pose.y ?? 20).toBe(20);
});

it('commits the travel last held when the release was never seen, wherever the pointer came back', () => {
  const { scene, box, handle } = held();
  // The pointer returns 200 to the right: the move fed before the end, and the end, both carry the flag.
  const back = { drag: { start: { x: 0, y: 0 }, current: { x: 200, y: 0 }, delta: { x: 200, y: 0 } }, unseenRelease: true } as InvocationCtx;
  handle.onMove!(back);
  expect(handle.previewPose!(box)).toMatchObject({ y: 5 });
  handle.onEnd!(back, 'commit');
  expect(scene.get(box)!.pose.x).toBeCloseTo(10);
  expect(scene.get(box)!.pose.y).toBeCloseTo(5);
});
