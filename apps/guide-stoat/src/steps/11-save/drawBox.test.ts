import { asNodeId, createScene, nodeShapesOf, shapeCoversPoint, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { BOX_PAINTER } from '../09-actions/drawBox';
import type { StoatData } from '../09-actions/model';

it("picks a box by its rounded outline and stroke, not its pose's corners", () => {
  const scene = createScene<StoatData, 'boxes', RectPose>({ systemLayers: [{ id: 'boxes' }] });
  const id = asNodeId('box');
  const pose = { x: 0, y: 0, width: 120, height: 80 };
  scene.add({
    id, kind: 'mark', layer: 'boxes', pose,
    data: { role: 'box', fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 2 } },
  });
  nodeShapesOf(scene).register(BOX_PAINTER);
  const covers = (x: number, y: number) => shapeCoversPoint(scene.get(id)!, pose, x, y, { shapes: nodeShapesOf(scene) });
  expect(covers(1, 1)).toBe(false);
  expect(covers(60, -0.5)).toBe(true);
  expect(covers(60, 40)).toBe(true);
});
