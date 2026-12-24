import { fireEvent, render, screen } from '@testing-library/react';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';
import { TreePanel } from './TreePanel';

it("writes a node's flags when its id reads as a layer's row, and the layer's row still writes the layer's", () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'boxes' }] });
  const id = asNodeId('layer:boxes');
  scene.add({ id, kind: 'group', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
  render(<TreePanel scene={scene} />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show layer:boxes' }));
  fireEvent.click(screen.getByRole('button', { name: 'Lock layer:boxes' }));
  expect(scene.get(id)).toMatchObject({ hidden: true, locked: true });
  expect(scene.layers[0]).toMatchObject({ visible: true, locked: false });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show boxes layer' }));
  expect(scene.layers[0].visible).toBe(false);
});
