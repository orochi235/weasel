import { expect, it } from 'vitest';
import { asNodeId, createScene } from '@weasel-js/core';
import { STOAT_SCENE } from './document';
import type { StoatData } from './drawBox';
import { addBox, canAddBox } from './edits';
import type { StoatLayer } from './Stoat';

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

it('adds nothing to a full lane, whoever calls it, and records no entry', () => {
  const scene = sceneOf();
  for (let i = 0; i < 4; i++) addBox(scene);
  expect(canAddBox(scene)).toBe('The lane is full');
  const nodes = scene.renderOrderNodes().length;
  const entries = scene.history.entries().undo.length;
  addBox(scene);
  expect(inLane(scene)).toHaveLength(4);
  expect(scene.renderOrderNodes()).toHaveLength(nodes);
  expect(scene.history.entries().undo).toHaveLength(entries);
});
