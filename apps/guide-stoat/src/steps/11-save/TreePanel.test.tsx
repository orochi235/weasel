import { fireEvent, render, screen } from '@testing-library/react';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';
import { TreePanel } from './TreePanel';

it("hides a node whose id reads as a layer's row, and leaves the layer alone", () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'boxes' }] });
  const id = asNodeId('layer:boxes');
  scene.add({ id, kind: 'group', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
  render(<TreePanel scene={scene} />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show layer:boxes' }));
  expect(scene.get(id)?.hidden).toBe(true);
  expect(scene.layers[0].visible).toBe(true);
});
