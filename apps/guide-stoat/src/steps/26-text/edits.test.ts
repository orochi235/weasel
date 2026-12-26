import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import { ID, STOAT_SCENE } from './document';
import { addBox, canAddBox } from './edits';
import type { StoatData, StoatLayer } from './model';

type StoatScene = ReturnType<typeof createScene<StoatData, StoatLayer>>;

it.each<[string, (scene: StoatScene, hidden: boolean) => void]>([
  ['the lane', (scene, hidden) => scene.setHidden(ID.lane, hidden)],
  ["the lane's page", (scene, hidden) => scene.setHidden(ID.page1, hidden)],
  ["the lane's layer", (scene, hidden) => scene.setLayerVisible('boxes', !hidden)],
])('adds nothing while %s is hidden, and adds again once it is shown', (_what, hide) => {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  const boxes = scene.childrenOf(ID.lane).length;
  hide(scene, true);
  const before = scene.historyEntries().length;
  expect(canAddBox(scene)).toBe('The lane is hidden');
  addBox(scene);
  expect(scene.childrenOf(ID.lane)).toHaveLength(boxes);
  expect(scene.historyEntries()).toHaveLength(before);
  hide(scene, false);
  expect(canAddBox(scene)).toBe(true);
  addBox(scene);
  expect(scene.childrenOf(ID.lane)).toHaveLength(boxes + 1);
});
