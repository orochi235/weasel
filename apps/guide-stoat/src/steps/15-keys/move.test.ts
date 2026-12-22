import { createScene, type InvocationCtx } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { moveBoxesAction } from './move';

it('previews and commits horizontal pointer travel inside a turned group', () => {
  const scene = createScene({ systemLayers: [{ id: 'boxes' }] });
  const group = scene.add({
    kind: 'group', layer: 'boxes', data: {},
    pose: { x: 100, y: 100, width: 80, height: 80, rotation: Math.PI / 2 },
  });
  const box = scene.add({
    kind: 'mark', layer: 'boxes', parent: group, data: {},
    pose: { x: 10, y: 20, width: 20, height: 20 },
  });
  const invoker = moveBoxesAction.invoker;
  if (invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing move');
  const start = { deps: { scene, operands: { get: () => [box] } } } as unknown as InvocationCtx;
  const end = {
    drag: { start: { x: 0, y: 0 }, current: { x: 15, y: 0 }, delta: { x: 15, y: 0 } },
  } as InvocationCtx;
  const handle = invoker.start(start);
  handle.onMove!(end);
  expect(handle.previewPose!(box)).toMatchObject({ y: 5 });
  expect(scene.get(box)!.pose.y).toBe(20);
  handle.onEnd!(end, 'commit');
  expect(scene.get(box)!.pose).toMatchObject({ y: 5 });
});
