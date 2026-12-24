import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { INITIAL, isConnector, type PathData } from './document';
import { shapesOf } from './ports';

it('offers no ports on a connector, filled or not', () => {
  const scene = createScene<PathData, 'default', RectPose>({ systemLayers: [{ id: 'default' }], initial: INITIAL });
  const link = asNodeId('link');
  const shapes = () => shapesOf(scene).map((node) => node.id);
  expect(shapes()).toEqual(['start', 'end']);
  scene.update(link, { data: { ...scene.get(link)!.data, fill: { paint: { color: '#ff0000' } } } });
  expect(isConnector(scene.get(link)!)).toBe(true);
  expect(shapes()).toEqual(['start', 'end']);
});
