import { createScene } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { moveBoxesAction } from './move';

const pose = { x: 10, y: 10, width: 20, height: 20 };

function setup() {
  const scene = createScene<unknown, string>({ systemLayers: [{ id: 'boxes' }] });
  const group = scene.add({ kind: 'group', layer: 'boxes', pose, data: {} });
  const box = scene.add({ kind: 'mark', layer: 'boxes', parent: group, pose, data: {} });
  const start = (ids: readonly (typeof box)[]) => {
    const invoker = moveBoxesAction.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing move');
    const world = { x: 0, y: 0 };
    const modifiers = { alt: false, shift: false, meta: false, ctrl: false };
    const handle = invoker.start({ world, modifiers, deps: { scene, operands: { get: () => ids, set: () => {} } } });
    return () => handle.onEnd?.({
      world, modifiers, deps: {},
      drag: { start: world, current: { x: 30, y: 0 }, delta: { x: 30, y: 0 } },
    }, 'commit');
  };
  return { scene, group, box, start };
}

it('does not write a captured box after an ancestor is locked', () => {
  const { scene, group, box, start } = setup();
  const release = start([box]);
  scene.setLocked(group, true);
  const history = scene.historyIndex();
  release();
  expect(scene.get(box)?.pose.x).toBe(10);
  expect(scene.historyIndex()).toBe(history);
});

it.each(['box', 'group'] as const)('writes nothing once the %s is hidden mid-drag', (which) => {
  const { scene, start, ...nodes } = setup();
  const release = start([nodes.box]);
  scene.setHidden(nodes[which], true);
  const history = scene.historyIndex();
  release();
  expect(scene.get(nodes.box)?.pose).toMatchObject({ x: 10, y: 10 });
  expect(scene.historyIndex()).toBe(history);
});

it('adds the travel to a pose edited mid-drag, and undoes back to the edit', () => {
  const { scene, box, start } = setup();
  const release = start([box]);
  scene.batch('Nudge', () => scene.setPose(box, { ...pose, x: 20 }));
  release();
  expect(scene.get(box)?.pose.x).toBe(50);
  scene.undo();
  expect(scene.get(box)?.pose.x).toBe(20);
});

it('commits the travel last held when the release was never seen, wherever the pointer came back', () => {
  const scene = createScene<unknown, string>({ systemLayers: [{ id: 'boxes' }] });
  const box = scene.add({ kind: 'mark', layer: 'boxes', pose, data: {} });
  const invoker = moveBoxesAction.invoker;
  if (invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing move');
  const world = { x: 0, y: 0 };
  const modifiers = { alt: false, shift: false, meta: false, ctrl: false };
  const handle = invoker.start({ world, modifiers, deps: { scene, operands: { get: () => [box], set: () => {} } } });
  const at = (x: number, unseenRelease?: true) => ({
    world, modifiers, deps: {}, drag: { start: world, current: { x, y: 0 }, delta: { x, y: 0 } }, ...(unseenRelease ? { unseenRelease } : {}),
  });
  handle.onMove?.(at(30));
  // The pointer returns 200 to the right: the move fed before the end, and the end, both carry the flag.
  handle.onMove?.(at(200, true));
  handle.onEnd?.(at(200, true), 'commit');
  expect(scene.get(box)?.pose.x).toBe(40);
});
