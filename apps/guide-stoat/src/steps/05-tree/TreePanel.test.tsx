import { fireEvent, render, screen } from '@testing-library/react';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import type { StoatData, StoatLayer } from './model';
import { TreePanel as TreePanel5 } from './TreePanel';
import { TreePanel as TreePanel6 } from '../06-ops/TreePanel';
import { TreePanel as TreePanel23 } from '../23-containers/TreePanel';

const BORDER = { paint: { color: '#8a94a6' }, width: 1 };
const BOX: StoatData = { role: 'box', fill: { paint: { color: '#fff' } }, stroke: { paint: { color: '#000' }, width: 1 } };

it.each([
  ['Chapter 5', TreePanel5],
  ['Chapter 6', TreePanel6],
  ['Chapter 23', TreePanel23],
])("%s: soloing a child on a higher layer than its parent keeps the parent shown", (_, TreePanel) => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const group = scene.add({
    id: asNodeId('group'), kind: 'group', layer: 'backdrop', pose: { x: 0, y: 0, width: 300, height: 100 },
    data: { role: 'group', border: BORDER },
  });
  const box = scene.add({ id: asNodeId('box'), parent: group, kind: 'mark', layer: 'boxes', pose: { x: 10, y: 10, width: 50, height: 50 }, data: BOX });
  const other = scene.add({ id: asNodeId('other'), kind: 'mark', layer: 'boxes', pose: { x: 100, y: 10, width: 50, height: 50 }, data: BOX });
  render(<TreePanel scene={scene} />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show box' }), { altKey: true });
  expect(scene.get(group)!.hidden ?? false).toBe(false);
  expect(scene.isHidden(box)).toBe(false);
  expect(scene.get(other)!.hidden).toBe(true);
});
