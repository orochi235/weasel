import {
  createScene,
  defaultNodeShapes,
  nodeShapesOf,
  type SceneNode,
  shapeCoversPoint,
} from '@weasel-js/core';
import { expect, it, vi } from 'vitest';
import type { WorldRect } from './frac';
import { MarkHistory } from './history';
import { createMarkScenes } from './markScenes';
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

const scenesWith = (notify: () => void) =>
  createMarkScenes({
    history: new MarkHistory(),
    contentOf: () => ({ width: 100, height: 100 }),
    exclusive: () => true,
    notify,
  });

it('tells subscribers about a change made inside a hold that then throws, once', () => {
  const notify = vi.fn();
  const scenes = scenesWith(notify);
  const scene = scenes.openScene('t');
  expect(() =>
    scenes.hold(() => {
      scene.add({ kind: 'mark', layer: 'marks', pose, data: { target: 't', kind: 'point' } });
      throw new Error('boom');
    }),
  ).toThrow('boom');
  expect(notify).toHaveBeenCalledTimes(1);
  scenes.hold(() => {});
  expect(notify).toHaveBeenCalledTimes(1);
});
