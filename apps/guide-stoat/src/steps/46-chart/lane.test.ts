import { expect, it } from 'vitest';
import { asNodeId, type ActionDeps, type NodeId } from '@weasel-js/core';
import { duplicateSelection } from '@weasel-js/editing';
import { ID, createFirstScene } from './document';
import { addBox } from './edits';

type StoatScene = ReturnType<typeof createFirstScene>;

/** A new document with `count` boxes added to its lane. */
function laneWith(count: number) {
  const scene = createFirstScene();
  for (let i = 0; i < count; i++) addBox(scene);
  return scene;
}

/** Runs Duplicate on `ids`, and answers the copies, or null when none were made. */
function duplicate(scene: StoatScene, ids: readonly NodeId[]) {
  let selected = ids;
  const operands = { get: () => selected, set: (next: readonly NodeId[]) => { selected = next; } };
  return duplicateSelection({ scene, operands } as unknown as ActionDeps, 12, 12);
}

const inLane = (scene: StoatScene) => scene.childrenOf(ID.lane);

it.each([[4, 1], [3, 2]])('holds four boxes: with %i in it, duplicating %i makes none and records nothing', (held, copied) => {
  const scene = laneWith(held);
  const before = inLane(scene);
  const poses = before.map((id) => scene.get(id)!.pose);
  const entries = scene.historyEntries().length;
  expect(duplicate(scene, before.slice(0, copied))).toBeNull();
  expect(inLane(scene)).toEqual(before);
  expect(before.map((id) => scene.get(id)!.pose)).toEqual(poses);
  expect(scene.historyEntries()).toHaveLength(entries);
});

it('takes a duplicate into its last free slot', () => {
  const scene = laneWith(3);
  expect(duplicate(scene, inLane(scene).slice(0, 1))).toHaveLength(1);
  expect(inLane(scene)).toHaveLength(4);
});

it('opens a file with five boxes in the lane, and lets one out', () => {
  const scene = laneWith(4);
  const saved = scene.toJSON();
  const nodes = saved.nodes as { id: NodeId; parent?: NodeId | null; pose: { x: number } }[];
  // Five across the lane's 560, each centered in a fifth of it, as the row placed them before it had a limit.
  const spot = (i: number) => 112 * (i + 0.5) - 60;
  const four = inLane(scene);
  const fifth = asNodeId('fifth');
  saved.nodes = [
    ...nodes.map((node) => (four.includes(node.id) ? { ...node, pose: { ...node.pose, x: spot(four.indexOf(node.id)) } } : node)),
    ...nodes.filter((node) => node.id === four[0]).map((node) => ({ ...node, id: fifth, pose: { ...node.pose, x: spot(4) } })),
  ] as unknown as typeof saved.nodes;
  scene.loadState(saved);
  expect(inLane(scene)).toHaveLength(5);

  const x = (id: NodeId) => (scene.get(id)!.pose as { x: number }).x;
  scene.remove(four[0]!);
  expect([four[1]!, four[2]!, four[3]!, fifth].map(x)).toEqual([10, 150, 290, 430]);
});
