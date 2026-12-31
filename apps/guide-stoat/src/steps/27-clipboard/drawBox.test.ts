import { expect, it } from 'vitest';
import {
  asNodeId, createScene, nodeShapesOf, pickWalk, scenePickSource, shapeCoversPoint, type RectPose,
} from '@weasel-js/core';
import type { Fill } from '@weasel-js/paint';
import { BOX_PAINTER, LANE_PAINTER } from './drawBox';
import type { StoatData, StoatLayer } from './model';

const [BACK, FRONT] = ['back', 'front'].map(asNodeId);
const FILL: Fill = { paint: { color: '#9ecae1' } };
const STROKE = { paint: { color: '#3182bd' }, width: 2 };
const SCALE = 16;

/** A node of `role` behind a box at (100, 100), 120 by 80, and the topmost node a press at a point picks at 1600%. */
function frontOver(role: 'box' | 'lane', frontFill: Fill) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const shapes = nodeShapesOf(scene);
  shapes.register(BOX_PAINTER);
  shapes.register(LANE_PAINTER);
  const of = (fill: Fill, as: 'box' | 'lane'): StoatData => (
    as === 'box' ? { role: 'box', fill, stroke: STROKE } : { role: 'lane', title: 'Lane', fill, stroke: STROKE }
  );
  scene.add({ id: BACK, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 400, height: 400 }, data: { role: 'box', fill: FILL, stroke: STROKE } });
  scene.add({ id: FRONT, kind: 'mark', layer: 'boxes', pose: { x: 100, y: 100, width: 120, height: 80 }, data: of(frontFill, role) });
  return (x: number, y: number) => pickWalk<RectPose>(scenePickSource(scene), {
    hits: (node, pose) => shapeCoversPoint(node as never, pose, x, y, { shapes, scale: SCALE, tolerance: 4 / SCALE }),
    // No node here is clipped.
    clipAdmits: () => true,
  }).at(-1);
}

it.each(['box', 'lane'] as const)('passes a press in the interior of a %s with no fill through to the box beneath', (role) => {
  const pick = frontOver(role, {});
  expect(pick(160, 140)).toBe(BACK);
  // Its outline is still inked, and still takes a press.
  expect(pick(100, 140)).toBe(FRONT);
  expect(frontOver(role, FILL)(160, 140)).toBe(FRONT);
});

it.each(['box', 'lane'] as const)('passes a press in the transparent corner of a %s through to the box beneath', (role) => {
  const pick = frontOver(role, FILL);
  // At 1600%, the pose's corner is past the stroke's outer edge and the pick tolerance, for either radius.
  expect(pick(100.1, 100.1)).toBe(BACK);
  expect(pick(110, 110)).toBe(FRONT);
});
