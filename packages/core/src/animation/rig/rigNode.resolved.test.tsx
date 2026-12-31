/** `useRigNode` binds again when what it resolves changes, though no node it reads was edited. */
import { expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { polygonFromPoints, type Path, type PolygonPath } from '@weasel-js/geom';
import type { Skeleton, Skin } from '@weasel-js/animator';
import { createScene } from '../../core/scene/scene';
import type { RectPose } from '../../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { Rig } from './bindRig';
import { useRigNode } from './rigNode';
import type { RestPath } from './skinBinding';

type Data = { skeleton?: Skeleton; skin?: Skin };
const ROOT: Skeleton = { joints: [{ name: 'root', parent: null, bind: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } }] };
const BOX: RectPose = { x: 0, y: 0, width: 10, height: 10 };

const newScene = () => createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });

function mount(scene: ReturnType<typeof newScene>, node: NodeId, restPath?: RestPath<RectPose>) {
  const seen: Rig[] = [];
  function Probe() {
    seen.push(useRigNode({ scene, node, restPath }));
    return null;
  }
  render(<Probe />);
  return () => seen[seen.length - 1]!;
}

it('follows a rig node that derives its pose from a node outside the rig', () => {
  const scene = newScene();
  const lead = scene.add({ kind: 'mark', layer: 'main', pose: BOX, data: {} });
  const node = scene.add({
    kind: 'group', layer: 'main', pose: BOX, data: { skeleton: ROOT },
    dependsOn: [lead], derivePose: (_node, deps) => ({ ...BOX, x: deps[0]!.pose.x + 5 }),
  });
  const rig = mount(scene, node);
  act(() => { scene.setPose(lead, { ...BOX, x: 100 }); });
  expect(rig().world().get('root')![6]).toBe(105);
});

it('binds a skin as its `restPath` starts, changes, and stops answering, and not while it answers alike', () => {
  const scene = newScene();
  const node = scene.add({ kind: 'group', layer: 'main', pose: BOX, data: { skeleton: ROOT } });
  const skinned = scene.add({ kind: 'mark', layer: 'main', parent: node, pose: BOX, data: { skin: { root: [1, 1] } } });
  const other = scene.add({ kind: 'mark', layer: 'main', pose: BOX, data: {} });
  let to: number | null = null;
  const path = (): Path | null => (to === null ? null : polygonFromPoints([{ x: 0, y: 0 }, { x: to, y: 5 }]));
  const rig = mount(scene, node, path);
  const answer = (next: number | null) => act(() => {
    to = next;
    scene.setPose(other, { ...BOX, x: Math.random() });
  });
  const shown = () => {
    act(() => { rig().pose({ root: { x: 1 } }); });
    const at = scene.overrides.read(skinned)?.path as PolygonPath | undefined;
    return at && Array.from(at.coords);
  };
  expect(shown()).toBeUndefined();
  answer(20);
  expect(shown()).toEqual([1, 0, 21, 5]);
  const before = rig();
  answer(20);
  expect(rig()).toBe(before);
  answer(30);
  expect(shown()).toEqual([1, 0, 31, 5]);
  answer(null);
  expect(shown()).toBeUndefined();
});
