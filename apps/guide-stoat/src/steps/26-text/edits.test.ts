import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import { ID, STOAT_SCENE } from './document';
import { BOX_COLORS, addBox, boxWithColor, canAddBox, colorIndexOf } from './edits';
import { boxColorOf } from './BoxColorSlider';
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

it("changes a faded box's color and keeps its opacity, and finds the faded color on its swatch", () => {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  const data = scene.get(ID.start)!.data;
  if (data?.role !== 'box') throw new Error('Start is a box');
  scene.update(ID.start, { data: { ...data, fill: { paint: { color: BOX_COLORS[0]!, opacity: 0.5 } } } });
  expect(colorIndexOf(scene, ID.start)).toBe(0);
  expect(boxWithColor(scene, ID.start, BOX_COLORS[0])).toBeUndefined();
  const next = boxWithColor(scene, ID.start, BOX_COLORS[2]);
  expect(next?.role === 'box' && next.fill.paint).toEqual({ color: BOX_COLORS[2], opacity: 0.5 });
  expect(boxColorOf(scene, ID.start).valueText).toBe(`${BOX_COLORS[0]} at 50% opacity`);
});
