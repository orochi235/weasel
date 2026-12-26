import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { INITIAL, isConnector, type PathData } from './document';
import { portNear, portsOf, shapesOf } from './ports';

const makeScene = (initial = INITIAL) => (
  createScene<PathData, 'default', RectPose>({ systemLayers: [{ id: 'default' }], initial })
);

it('offers no ports on a connector, filled or not', () => {
  const scene = makeScene();
  const link = asNodeId('link');
  const shapes = () => shapesOf(scene).map((node) => node.id);
  expect(shapes()).toEqual(['start', 'end']);
  scene.update(link, { data: { ...scene.get(link)!.data, fill: { paint: { color: '#ff0000' } } } });
  expect(isConnector(scene.get(link)!)).toBe(true);
  expect(shapes()).toEqual(['start', 'end']);
});

it('offers no ports on a hidden shape, or on a shape in a hidden group, and keeps them on a locked one', () => {
  const scene = makeScene();
  const end = asNodeId('end');
  const ports = () => portsOf(scene).map((port) => port.node);
  scene.setHidden(end, true);
  expect(shapesOf(scene).map((node) => node.id)).toEqual(['start']);
  expect(ports()).not.toContain('end');
  expect(portNear(scene, { x: 380, y: 225 })).toBeNull();

  scene.setHidden(end, false);
  const group = scene.add({ kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 600, height: 400 }, data: { path: [] } as never });
  scene.move(end, group);
  expect(shapesOf(scene).map((node) => node.id)).toContain('end');
  scene.setHidden(group, true);
  expect(shapesOf(scene).map((node) => node.id)).toEqual(['start']);

  scene.setHidden(group, false);
  scene.setLocked(end, true);
  expect(shapesOf(scene).map((node) => node.id)).toContain('end');
});
