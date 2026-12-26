import { expect, it } from 'vitest';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { listedOf } from './SelectionList';
import type { StoatData, StoatLayer } from '../27-clipboard/model';

it('lists a picture on the backdrop layer, in paint order, and not the backdrop itself', () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  const paint = { paint: { color: '#000' } };
  scene.add({ id: asNodeId('back'), kind: 'mark', layer: 'backdrop', pose, data: { role: 'backdrop', fill: paint } });
  scene.add({ id: asNodeId('pic'), kind: 'mark', layer: 'backdrop', pose, data: { image: { src: 'data:,' } } as unknown as StoatData });
  scene.add({ id: asNodeId('box'), kind: 'mark', layer: 'boxes', pose, data: { role: 'box', fill: paint, stroke: { ...paint, width: 1 } } });
  expect(listedOf(scene).map((n) => n.id)).toEqual(['pic', 'box']);
});
