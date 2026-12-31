import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import type { ActionDeps, NodeId } from '@weasel-js/routing';
import { duplicateSelection } from '@weasel-js/editing';
import { ID, STOAT_SCENE } from './document';
import { addBox } from './edits';
import type { StoatData, StoatLayer } from './model';

/** A new document with `count` boxes added to its lane. */
function laneWith(count: number) {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  for (let i = 0; i < count; i++) addBox(scene);
  return scene;
}
type StoatScene = ReturnType<typeof laneWith>;

/** Runs Duplicate on `ids`, and answers the copies, or null when none were made. */
function duplicate(scene: StoatScene, ids: readonly NodeId[]) {
  let selected = ids;
  const operands = { get: () => selected, set: (next: readonly NodeId[]) => { selected = next; } };
  return duplicateSelection({ scene, operands } as unknown as ActionDeps, 12, 12);
}

const inLane = (scene: StoatScene) => scene.childrenOf(ID.lane);
const posesOf = (scene: StoatScene) => inLane(scene).map((id) => scene.get(id)!.pose);

it.each([[4, 1], [3, 2]])('holds four boxes: with %i in it, duplicating %i makes none and records nothing', (held, copied) => {
  const scene = laneWith(held);
  const before = inLane(scene);
  const poses = posesOf(scene);
  const entries = scene.historyEntries().length;
  expect(duplicate(scene, before.slice(0, copied))).toBeNull();
  expect(inLane(scene)).toEqual(before);
  expect(posesOf(scene)).toEqual(poses);
  expect(scene.historyEntries()).toHaveLength(entries);
});

it('takes a duplicate into its last free slot', () => {
  const scene = laneWith(3);
  expect(duplicate(scene, inLane(scene).slice(0, 1))).toHaveLength(1);
  expect(inLane(scene)).toHaveLength(4);
});

it('reorders a full lane, and undoes and redoes around it', () => {
  const scene = laneWith(4);
  const [first, ...rest] = inLane(scene);
  scene.batch('Reorder', () => scene.reorder(first!, 3));
  expect(inLane(scene)).toEqual([...rest, first]);
  scene.undo();
  expect(inLane(scene)).toEqual([first, ...rest]);
  scene.undo();
  expect(inLane(scene)).toHaveLength(3);
  scene.redo();
  expect(inLane(scene)).toHaveLength(4);
  scene.redo();
  expect(inLane(scene)).toEqual([...rest, first]);
});
