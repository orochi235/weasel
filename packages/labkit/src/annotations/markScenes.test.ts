import {
  createScene,
  defaultNodeShapes,
  nodeShapesOf,
  type SceneNode,
  shapeCoversPoint,
} from '@weasel-js/core';
import { expect, it } from 'vitest';
import type { WorldRect } from './frac';
import { createMarkStore } from './store';
import type { AnnotationData } from './types';

const pose: WorldRect = { x: 50, y: 50, width: 0, height: 0 };
const point = {
  id: 'p',
  kind: 'mark',
  layer: 'marks',
  pose,
  data: { target: 't', kind: 'point' },
} as unknown as SceneNode<AnnotationData, 'marks', WorldRect>;

const reaches = (shapes: ReturnType<typeof nodeShapesOf>) =>
  shapeCoversPoint(point, pose, 54, 50, { scale: 1, shapes });

it("picks a point mark by its ring in a mark scene, and leaves other scenes' shapes alone", () => {
  const store = createMarkStore({
    targets: () => [{ id: 't', content: { width: 100, height: 100 } }],
  });
  expect(reaches(nodeShapesOf(store.openScene('t')))).toBe(true);
  const other = createScene<AnnotationData, 'marks', WorldRect>({
    systemLayers: [{ id: 'marks' }],
  });
  expect(reaches(nodeShapesOf(other))).toBe(false);
  expect(reaches(defaultNodeShapes)).toBe(false);
});
