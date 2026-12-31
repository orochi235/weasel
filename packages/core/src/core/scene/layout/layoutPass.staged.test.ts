import { expect, it } from 'vitest';
import type { LayoutStrategy } from '../../../layout/types';
import { IDENTITY_POSE_COMPOSITION } from '../posing/composePose';
import { createScene } from '../scene';
import type { RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';

const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

it('places an arrival beside a derivation whose input moved during departure', () => {
  const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION });
  const group = scene.add({ kind: 'group', layer: 'main', pose: box(0), data: null });
  const child = { kind: 'mark' as const, layer: 'main' as const, data: null, parent: group, pose: box(0) };
  const source = scene.add(child);
  const derived = scene.add({ ...child, dependsOn: [source], derivePose: (_node, [dep]) => box(dep!.pose.x + 20) });
  const gone = scene.add(child);
  const layout: LayoutStrategy<RectPose> = {
    snap: { pickTarget: () => null }, getDropTargets: () => [], commitDrop: () => [],
    reflowPoses: () => new Map(), childPoses: () => new Map(),
    depart: () => ({ poses: new Map([[source, box(100)]]) }),
    arrive: (_container, children, joined) => {
      const beside = children.find(({ id }) => id === derived)!.pose.x + 10;
      return { poses: new Map([...joined].map((id) => [id, box(beside)])) };
    },
  };
  scene.setLayout(group, layout);
  let arrival!: NodeId;
  scene.batch('Replace', () => {
    scene.remove(gone);
    arrival = scene.add(child);
  });
  expect(scene.get(arrival)?.pose.x).toBe(130);
});
