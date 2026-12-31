import { asNodeId, createScene, pathNode, type RectPose } from '@weasel-js/core';
import { ellipsePath } from '@weasel-js/geom';
import { expect, it } from 'vitest';
import { INITIAL, isConnector, type PathData, type PathProps } from './document';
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

it('declines a port of another shape that lies on the source port', () => {
  // The ellipse's left port sits on the rectangle's right port, (160, 100).
  const scene = makeScene([
    INITIAL[0]!,
    pathNode<PathProps, 'default'>('end', ellipsePath({ x: 160, y: 55, width: 140, height: 90 }), {
      fill: { paint: { color: '#a1d99b' } },
    }),
  ]);
  // The drag starts from the rectangle's port; a press there could take either shape's, both being under it.
  const from = portsOf(scene).find((port) => port.node === 'start' && port.at.x === 160 && port.at.y === 100)!;
  expect(from).toBeDefined();
  expect(portNear(scene, { x: 160, y: 100 }, from)).toBeNull();
  // A port of the other shape away from the source is still taken.
  expect(portNear(scene, { x: 230, y: 55 }, from)?.node).toBe('end');
});
