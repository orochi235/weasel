import { expect, it } from 'vitest';
import { createScene, nodeShapesOf, shapeCoversPoint, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { ID, STOAT_SCENE } from './document';
import { BOX_PAINTER, LANE_PAINTER } from './drawBox';
import type { StoatData, StoatLayer } from './model';

/** Whether a press at (x, y), at `scale`, lands on `id` as the canvas picks it: on its painter's silhouette and ink. */
function covers(id: NodeId, x: number, y: number, scale: number) {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  const shapes = nodeShapesOf(scene);
  shapes.register(BOX_PAINTER);
  shapes.register(LANE_PAINTER);
  const node = scene.get(id)!;
  return shapeCoversPoint(node, node.pose, x, y, { shapes, scale, tolerance: 4 / scale });
}

it('picks a box by its rounded outline, so a press in its empty corner reaches what is under it', () => {
  // Start's pose is (40, 40) on its page, 120 × 80, with corners rounded 10. At 400%, the pose's corner is about 7
  // screen pixels past the stroke's outer edge.
  expect(covers(ID.start, 40.5, 40.5, 4)).toBe(false);
  expect(covers(ID.start, 60, 60, 4)).toBe(true);
  expect(covers(ID.start, 40.5, 80, 4)).toBe(true);
});

it("picks the lane by its rounded outline too, half a box's", () => {
  // The lane's pose is (20, 170), 560 × 120, with corners rounded 5.
  expect(covers(ID.lane, 20.3, 170.3, 8)).toBe(false);
  expect(covers(ID.lane, 40, 200, 8)).toBe(true);
});
