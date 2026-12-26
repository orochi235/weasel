import { expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { ID, STOAT_SCENE } from './document';
import { addBox, canAddBox } from './edits';
import type { StoatData, StoatLayer } from './model';

const sceneOf = () => createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
type StoatScene = ReturnType<typeof sceneOf>;

it.each<[string, (scene: StoatScene, hidden: boolean) => void]>([
  ['the lane', (scene, hidden) => scene.setHidden(ID.lane, hidden)],
  ["the lane's page", (scene, hidden) => scene.setHidden(ID.page1, hidden)],
  ["the lane's layer", (scene, hidden) => scene.setLayerVisible('boxes', !hidden)],
])('adds nothing while %s is hidden, and adds again once it is shown', (_what, hide) => {
  const scene = sceneOf();
  const held = scene.childrenOf(ID.lane).length;
  hide(scene, true);
  const before = scene.historyEntries().length;
  expect(canAddBox(scene)).toBe('The lane is hidden');
  addBox(scene);
  expect(scene.childrenOf(ID.lane)).toHaveLength(held);
  expect(scene.historyEntries()).toHaveLength(before);
  hide(scene, false);
  expect(canAddBox(scene)).toBe(true);
  addBox(scene);
  expect(scene.childrenOf(ID.lane)).toHaveLength(held + 1);
});

it('says there is no lane once the lane is gone', () => {
  const scene = sceneOf();
  scene.remove(ID.lane);
  expect(canAddBox(scene)).toBe('There is no lane to add to');
});
