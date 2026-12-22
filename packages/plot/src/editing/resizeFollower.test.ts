import { createScene, type NodeId, type RectPose } from '@weasel-js/core';
import * as ops from '@weasel-js/core/ops';
import { expect, it } from 'vitest';
import { plotSpecs, type PlotSceneData, type PlotSpec } from '../plotScene';
import { plotResizeFollower } from './resizeFollower';

const root = 'p' as NodeId;
const measure = (text: string) => ({ width: text.length * 7, height: 14 });

function setup() {
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const specs = plotSpecs({
    kind: 'xychart', title: 'Sales', series: [{ kind: 'bar', values: [4, 6] }],
  }, { id: root, box: { x: 0, y: 0, width: 400, height: 300 }, measure });
  for (const spec of specs) scene.add(spec as PlotSpec);
  const pose = { ...scene.get(root)!.pose, width: 600 };
  return { scene, pose, follower: plotResizeFollower(scene as never, measure) };
}

it.each([{}, undefined])('uses replacement data even when the plot trait is removed (%s)', (data) => {
  const { scene, follower, pose } = setup();
  const before = scene.get(root)!;
  const writes = [
    ops.setPose({ id: root, from: before.pose, to: pose }),
    ops.setData({ id: root, from: before.data, to: data }),
  ];
  expect.soft(follower.preview(new Map([[root, pose]]), new Map([[root, data]]))).toEqual([]);
  expect(follower.finish(writes, 'Resize')).toEqual(writes);
});
