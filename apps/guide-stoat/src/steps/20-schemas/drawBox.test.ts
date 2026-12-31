import { expect, it } from 'vitest';
import { asNodeId, createScene, nodeShapesOf, shapeCoversPoint, type RectPose } from '@weasel-js/core';
import { BOX_PAINTER } from './drawBox';
import type { BoxData, StoatData, StoatLayer } from '../18-picking/model';

function startOn(fill: BoxData['fill'] = { paint: { color: '#9ecae1' } }) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const shapes = nodeShapesOf(scene);
  shapes.register(BOX_PAINTER);
  const id = scene.add({
    id: asNodeId('start'), kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 },
    data: { role: 'box', fill, stroke: { paint: { color: '#3182bd' }, width: 2 } },
  });
  const node = scene.get(id)!;
  return (x: number, y: number, scale: number) => shapeCoversPoint(node, node.pose, x, y, { shapes, scale, tolerance: 4 / scale });
}

it('picks a box by its rounded outline, not the corners of its pose', () => {
  const covers = startOn();
  // At 400%, the pose's corner is about 7 screen pixels past the stroke's outer edge.
  expect(covers(40.5, 40.5, 4)).toBe(false);
  expect(covers(60, 60, 4)).toBe(true);
  expect(covers(40.5, 80, 4)).toBe(true);
});

it('picks a box with no fill on its outline alone', () => {
  const covers = startOn({});
  expect(covers(100, 80, 1)).toBe(false);
  expect(covers(40, 80, 1)).toBe(true);
});
