import { expect, it } from 'vitest';
import { asNodeId, type RectPose } from '@weasel-js/core';
import type { ActionDeps, NodeId } from '@weasel-js/routing';
import { duplicateSelection, groupAction, ungroupAction } from '@weasel-js/editing';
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

/** Runs `action` on `ids` as the canvas would, the selection standing in for its operands. */
function run(scene: StoatScene, action: typeof groupAction, ids: readonly NodeId[]) {
  let selected = ids;
  const operands = { get: () => selected, set: (next: readonly NodeId[]) => { selected = next; } };
  (action.invoker as { run(deps: unknown): void }).run({ scene, operands });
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

// The fifth's id sorts after the fourth's and then before it, so the order cannot come from the ids.
it.each(['fifth', 'added-0'])('opens a file with five boxes in the lane, and lets one out in order (fifth is %s)', (fifthId) => {
  const scene = laneWith(4);
  const saved = scene.toJSON();
  const { nodes } = saved;
  // Five across the lane's 560, each centered in a fifth of it, as the row placed them before it had a limit.
  const spot = (i: number) => 112 * (i + 0.5) - 60;
  const four = inLane(scene);
  const slotOf = (id: string) => four.indexOf(asNodeId(id));
  const fifth = asNodeId(fifthId);
  saved.nodes = [
    ...nodes.map((node) => (slotOf(node.id) < 0 ? node : { ...node, pose: { ...node.pose, x: spot(slotOf(node.id)) } })),
    ...nodes.filter((node) => node.id === four[0]).map((node) => ({ ...node, id: fifth, pose: { ...node.pose, x: spot(4) } })),
  ];
  scene.loadState(saved);
  expect(inLane(scene)).toHaveLength(5);

  const x = (id: NodeId) => (scene.get(id)!.pose as { x: number }).x;
  scene.remove(four[0]!);
  expect([four[1]!, four[2]!, four[3]!, fifth].map(x)).toEqual([10, 150, 290, 430]);
});

/** Writes a new height to box `id`, which the lane's layout pass places again. */
function resize(scene: StoatScene, id: NodeId, height: number) {
  const pose = scene.get(id)!.pose as RectPose;
  scene.batch('Resize', () => scene.setPose(id, { ...pose, height }));
}

const poseOf = (scene: StoatScene, id: NodeId) => scene.get(id)!.pose as RectPose;

it.each([[80, 20], [60, 30], [120, 20], [140, 20]])('keeps a box %i high below the title, at y %i', (height, y) => {
  const scene = laneWith(3);
  const boxes = inLane(scene);
  const xs = boxes.map((id) => poseOf(scene, id).x);
  resize(scene, boxes[1]!, height);
  expect(poseOf(scene, boxes[1]!)).toMatchObject({ y, height });
  // The slots share one y, so the shift down does not change which slot a box reads as in.
  expect(inLane(scene)).toEqual(boxes);
  expect(boxes.map((id) => poseOf(scene, id).x)).toEqual(xs);
  addBox(scene);
  expect(inLane(scene).slice(0, 3).map((id) => poseOf(scene, id).y)).toEqual([20, y, 20]);
  expect(inLane(scene).slice(0, 3).map((id) => poseOf(scene, id).x)).toEqual([10, 150, 290]);
});

it.each([2, 4])('takes nothing but boxes: grouping %i boxes in it changes nothing and records nothing', (count) => {
  const scene = laneWith(4);
  const before = inLane(scene);
  const poses = before.map((id) => scene.get(id)!.pose);
  const entries = scene.historyEntries().length;
  run(scene, groupAction, before.slice(0, count));
  expect(inLane(scene)).toEqual(before);
  expect(before.map((id) => scene.get(id)!.pose)).toEqual(poses);
  expect(scene.historyEntries()).toHaveLength(entries);
  expect([...scene.nodes.values()].filter((n) => n.kind === 'group' && n.parent === ID.lane)).toEqual([]);
});

/** A document whose lane holds a group of two boxes, as a file saved before the lane refused one would. */
function laneWithGroup() {
  const scene = laneWith(2);
  const saved = scene.toJSON();
  const [a, b] = inLane(scene);
  const held = asNodeId('held');
  const group = { id: held, parent: ID.lane, kind: 'group', layer: 'boxes', pose: { x: 0, y: 0, width: 560, height: 120 }, data: { role: 'group' } };
  // A parent is listed before its children, so the group goes in just ahead of the first box.
  saved.nodes = saved.nodes.flatMap((node) => [
    ...(node.id === a ? [group] : []),
    node.id === a || node.id === b ? { ...node, parent: held } : node,
  ]) as typeof saved.nodes;
  scene.loadState(saved);
  return { scene, held, boxes: [a!, b!] };
}

it('opens a file with a group in the lane, and ungroups it into the lane', () => {
  const { scene, held, boxes } = laneWithGroup();
  expect(inLane(scene)).toEqual([held]);
  run(scene, ungroupAction, [held]);
  expect([...inLane(scene)].sort()).toEqual([...boxes].sort());
  expect(scene.get(held)).toBeUndefined();
});

it('lets a group already in the lane move out of it', () => {
  const { scene, held } = laneWithGroup();
  scene.batch('Move out', () => scene.move(held, ID.page1));
  expect(inLane(scene)).toEqual([]);
  expect(scene.get(held)!.parent).toBe(ID.page1);
});
