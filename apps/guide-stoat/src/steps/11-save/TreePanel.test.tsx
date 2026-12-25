import { fireEvent, render, screen } from '@testing-library/react';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import type { StoatData, StoatLayer } from '../09-actions/model';
import { TreePanel } from '../06-ops/TreePanel';

it("hides a node whose id reads as a layer's row, and leaves the layer alone", () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'boxes' }] });
  const id = asNodeId('layer:boxes');
  scene.add({ id, kind: 'group', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
  render(<TreePanel scene={scene} />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show layer:boxes' }));
  expect(scene.get(id)?.hidden).toBe(true);
  expect(scene.layers[0].visible).toBe(true);
});

it('shows one row alone with an Alt-click as one undo entry, which one undo puts back', () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'boxes' }] });
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  const ids = ['a', 'b', 'c'].map((name) => scene.add({ id: asNodeId(name), kind: 'group', layer: 'boxes', pose, data: {} }));
  const hidden = () => ids.map((id) => scene.get(id)?.hidden === true);
  const before = scene.historyEntries().length;
  render(<TreePanel scene={scene} />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show b' }), { altKey: true });
  expect(hidden()).toEqual([true, false, true]);
  expect(scene.historyEntries()).toHaveLength(before + 1);
  scene.undo();
  expect(hidden()).toEqual([false, false, false]);
});
