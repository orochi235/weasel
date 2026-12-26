import { expect, it } from 'vitest';
import { asNodeId, createScene } from '@weasel-js/core';
import { labelData } from '../26-text/label';
import { ID, STOAT_SCENE } from './document';
import { addBox, canAddBox } from './edits';
import type { StoatData, StoatLayer } from './model';

const sceneOf = () => createScene<StoatData, StoatLayer>(STOAT_SCENE);

/** Each box in the lane, by its label's text and its fill. */
const inLane = (scene: ReturnType<typeof sceneOf>) => scene.childrenOf(asNodeId('lane')).map((id) => {
  const data = scene.get(id)?.data;
  const label = scene.get(scene.childrenOf(id)[0])?.data;
  return [
    label?.role === 'label' ? label.text : undefined,
    data?.role === 'box' ? (data.fill.paint as { color?: string }).color : undefined,
  ];
});

it('gives a new box the number of a deleted one, never one still in the document', () => {
  const scene = sceneOf();
  addBox(scene);
  addBox(scene);
  scene.remove(scene.childrenOf(asNodeId('lane'))[0]);
  addBox(scene);
  expect(inLane(scene)).toEqual([['Box 2', '#fdd0a2'], ['Box 1', '#dadaeb']]);
});

it('numbers added boxes from 1 whatever was drawn, and keeps the number of one moved out of the lane', () => {
  const scene = sceneOf();
  scene.add({
    kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'box', fill: { paint: { color: '#000000' } }, stroke: { paint: { color: '#000000' }, width: 2 } },
  });
  addBox(scene);
  expect(inLane(scene)).toEqual([['Box 1', '#dadaeb']]);
  scene.move(scene.childrenOf(asNodeId('lane'))[0], asNodeId('page-2'));
  addBox(scene);
  expect(inLane(scene)).toEqual([['Box 2', '#fdd0a2']]);
});

it("skips a number a copy's label still reads after its original is deleted", () => {
  const scene = sceneOf();
  addBox(scene);
  // A pasted or duplicated copy of Box 1: an id of its own, and its original's label.
  const copy = scene.add({
    kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'box', fill: { paint: { color: '#000000' } }, stroke: { paint: { color: '#000000' }, width: 2 } },
  });
  scene.add({ parent: copy, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 }, data: labelData('Box 1') });
  scene.remove(scene.childrenOf(asNodeId('lane'))[0]);
  addBox(scene);
  expect(inLane(scene)).toEqual([['Box 2', '#fdd0a2']]);
});

it('refuses to add a box to a lane whose page is hidden, and adds nothing', () => {
  const scene = sceneOf();
  scene.setHidden(ID.page1, true);
  expect(canAddBox(scene)).toBe('The lane is hidden');
  const entries = scene.historyEntries().length;
  addBox(scene);
  expect(inLane(scene)).toEqual([]);
  expect(scene.historyEntries()).toHaveLength(entries);
});
