import { expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { ID, STOAT_SCENE } from './document';
import { addBox } from './edits';
import type { StoatData, StoatLayer } from './model';

it('takes back a group made of two boxes in the lane, whole, with nothing recorded', () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  addBox(scene);
  addBox(scene);
  const held = scene.childrenOf(ID.lane);
  const poses = held.map((id) => scene.get(id)!.pose);
  const [first, second] = held;
  const entries = scene.historyEntries().length;
  // What the kit's Group does, in one entry: a group in the members' parent, and the members moved into it. The
  // lane's refusal reaches the writer.
  expect(() => scene.batch('Group', () => {
    const group = scene.add({
      kind: 'group', layer: 'boxes', parent: ID.lane, pose: { x: 0, y: 0, width: 100, height: 80 },
      data: { role: 'group' } as never,
    });
    scene.move(first!, group);
    scene.move(second!, group);
  })).toThrow(/refused/);
  expect(scene.childrenOf(ID.lane)).toEqual(held);
  expect(held.map((id) => scene.get(id)!.pose)).toEqual(poses);
  expect(scene.historyEntries()).toHaveLength(entries);
});

it('still takes a box added to it', () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  const held = scene.childrenOf(ID.lane).length;
  addBox(scene);
  expect(scene.childrenOf(ID.lane)).toHaveLength(held + 1);
});
