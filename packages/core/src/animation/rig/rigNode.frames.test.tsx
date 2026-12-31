/** A rig in the scene poses its nodes where they are drawn, whatever containers hold it. */
import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import {
  boundsOfPath, pathInWorld, poseFrameOf, transformPoint, type Path, type FramedRect as Bounds,
} from '@weasel-js/geom';
import type { Skeleton, Skin } from '@weasel-js/animator';
import { createScene } from '../../core/scene/scene';
import { IDENTITY_POSE_COMPOSITION, type PoseComposition } from '../../core/scene/posing/composePose';
import type { RectPose } from '../../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { sceneDerivedPathOf } from '../../canvas/nodeDraw/derivedPath';
import { worldPoseOf } from '../../interactions/actions/transforms/poseFrame';
import type { Rig } from './bindRig';
import { useRigNode } from './rigNode';

type Data = { skeleton?: Skeleton; skin?: Skin; joint?: string; path?: Path };

/** In the rig node's box at (100, 50): the shoulder at (100, 100), the elbow at (150, 100). */
const ARM: Skeleton = {
  joints: [
    { name: 'upper', parent: null, bind: { x: 0, y: 50, rotation: 0, scaleX: 1, scaleY: 1 } },
    { name: 'lower', parent: 'upper', bind: { x: 50, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } },
  ],
};
const OUTER: RectPose = { x: 40, y: 20, width: 400, height: 300 };
const BENT = { lower: { rotation: Math.PI / 2 } };

/** A rig under `outer`: a sleeve bent by both joints, and a hand at (200, 100) in a palm, both riding `lower`. */
function armUnder(outer: RectPose) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const body = scene.add({ kind: 'group', layer: 'main', pose: outer, data: {} });
  const rig = scene.add({ kind: 'group', layer: 'main', parent: body, pose: { x: 60, y: 30, width: 100, height: 100 }, data: { skeleton: ARM } });
  const sleeve = scene.add({
    kind: 'mark', layer: 'main', parent: rig, pose: { x: 0, y: 45, width: 100, height: 10 },
    data: { path: { kind: 'rect', x: 0, y: 45, width: 100, height: 10 }, skin: { upper: [1, 0, 0, 1], lower: [0, 1, 1, 0] } },
  });
  const palm = scene.add({ kind: 'group', layer: 'main', parent: rig, pose: { x: 80, y: 30, width: 40, height: 40 }, data: { joint: 'lower' } });
  const hand = scene.add({ kind: 'mark', layer: 'main', parent: palm, pose: { x: 10, y: 10, width: 20, height: 20 }, data: { joint: 'lower' } });
  const seen: Rig[] = [];
  function Probe() {
    seen.push(useRigNode({ scene, node: rig }));
    return null;
  }
  render(<Probe />);
  const centerOf = (id: NodeId, reading: 'shown' | 'document' = 'shown'): [number, number] => {
    const p = worldPoseOf(scene, id, reading)!;
    return [p.x + p.width / 2, p.y + p.height / 2];
  };
  /** The box the sleeve's path is painted in. */
  const paintedBounds = () => boundsOfPath(sceneDerivedPathOf(scene)(scene.get(sleeve)!, worldPoseOf(scene, sleeve))!);
  return { scene, body, sleeve, palm, hand, centerOf, paintedBounds, rig: () => seen[seen.length - 1] };
}

const near = (got: readonly number[], want: readonly number[]) => {
  expect(got).toHaveLength(want.length);
  got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 3));
};

describe('a rig node inside a container', () => {
  it('shows its nodes at the bind pose where they are stored', () => {
    const t = armUnder(OUTER);
    act(() => t.rig().pose({}));
    for (const id of [t.sleeve, t.palm, t.hand]) near(t.centerOf(id), t.centerOf(id, 'document'));
  });

  it('bends a skinned path about its joint as drawn', () => {
    const t = armUnder(OUTER);
    act(() => t.rig().pose(BENT));
    const bounds = { x: 100, y: 95, width: 55, height: 55 };
    expect(t.paintedBounds()).toMatchObject(bounds);
    expect(worldPoseOf(t.scene, t.sleeve)).toMatchObject(bounds);
  });

  it('carries a node and the container holding it by one motion, not two', () => {
    const t = armUnder(OUTER);
    act(() => t.rig().pose(BENT));
    near(t.centerOf(t.palm), [150, 150]);
    near(t.centerOf(t.hand), [150, 150]);
  });

  it('turns with the container', () => {
    const turned = { ...OUTER, rotation: 0.6 };
    const t = armUnder(turned);
    act(() => t.rig().pose(BENT));
    near(t.centerOf(t.hand), transformPoint(poseFrameOf(turned)!, 150, 150));
    // The path is bent as drawn, so the pose it is shown in has no turn left to apply.
    expect(worldPoseOf(t.scene, t.sleeve)!.rotation ?? 0).toBeCloseTo(0, 6);
    expect(worldPoseOf(t.scene, t.sleeve)).toMatchObject(rounded(t.paintedBounds()));
  });

  it('follows the container as a gesture shows it moved, and once the move is stored', () => {
    const t = armUnder(OUTER);
    act(() => t.rig().pose(BENT));
    const drag = t.scene.overrides.hold();
    act(() => { drag.set([[t.body, { ...OUTER, x: OUTER.x + 30 }]]); });
    near(t.centerOf(t.hand), [180, 150]);
    act(() => { drag.drop(); t.scene.setPose(t.body, { ...OUTER, x: OUTER.x + 30 }); });
    act(() => t.rig().pose(BENT));
    near(t.centerOf(t.hand), [180, 150]);
  });

  it('bakes its nodes where it shows them', () => {
    const t = armUnder({ ...OUTER, rotation: 0.6 });
    act(() => t.rig().pose(BENT));
    const shown = [t.sleeve, t.palm, t.hand].map((id) => t.centerOf(id));
    const painted = t.paintedBounds();
    act(() => t.rig().bake());
    [t.sleeve, t.palm, t.hand].forEach((id, i) => near(t.centerOf(id, 'document'), shown[i]));
    const baked = t.scene.get(t.sleeve)!;
    expect(boundsOfPath(pathInWorld(baked.data.path!, worldPoseOf(t.scene, t.sleeve)!))).toMatchObject(rounded(painted));
  });
});

/** `b`, to the precision a float path and a double pose agree to. */
function rounded(b: Bounds) {
  return Object.fromEntries((['x', 'y', 'width', 'height'] as const).map((k) => [k, expect.closeTo(b[k], 3)]));
}

it('poses a node as it stands in a scene whose containers carry nothing', () => {
  const scene = createScene<Data, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION as PoseComposition<RectPose>,
  });
  const rig = scene.add({ kind: 'group', layer: 'main', pose: { x: 100, y: 50, width: 100, height: 100 }, data: { skeleton: ARM } });
  const hand = scene.add({ kind: 'mark', layer: 'main', parent: rig, pose: { x: 190, y: 90, width: 20, height: 20 }, data: { joint: 'lower' } });
  let live!: Rig;
  function Probe() {
    live = useRigNode({ scene, node: rig });
    return null;
  }
  render(<Probe />);
  act(() => live.pose(BENT));
  const at = scene.overrides.read(hand)!.pose!;
  near([at.x + at.width / 2, at.y + at.height / 2], [150, 150]);
});
