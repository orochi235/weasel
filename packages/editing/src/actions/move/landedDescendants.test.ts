/** The ops that bring along an envelope's members when a commit lands the envelope somewhere the drag did not. */
import { describe, expect, it } from 'vitest';
import { createScene, RIGID_POSE_COMPOSITION, RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '@weasel-js/core/engine';
import { unionOfChildren, sceneViewPoseAdapter, rebaseLocalPose, composeChildFrame } from '@weasel-js/core/engine';
import { poseLinearOf } from '@weasel-js/geom';
import type { NodeId, Op, RectPose, Scene } from '@weasel-js/core';
import * as ops from '@weasel-js/core/ops';
import { landedDescendantOps } from './landedDescendants';

const descriptorOf = () => RECT_POSE_DESCRIPTOR as PoseDescriptor<unknown>;

function scene(rotation: number) {
  const s = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
  const box = s.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 200, height: 200, rotation } });
  const group = s.add({
    kind: 'group', layer: 'main', parent: box, data: {}, pose: { x: 0, y: 0, width: 10, height: 10 },
    dependsOn: 'children', derivePose: unionOfChildren,
  });
  const mark = s.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: { x: 30, y: 40, width: 10, height: 10 } });
  return { s: s as unknown as Scene<unknown, string, unknown>, group, mark };
}

const toOf = (out: Op[], id: NodeId) =>
  (out.find((op) => op.name === 'transform' && (op.args as { id: string }).id === id)?.args as { to: RectPose } | undefined)?.to;

describe('landedDescendantOps', () => {
  it('moves a member by its envelope\'s landing in the frame both are stored in, when that frame is turned', () => {
    const { s, group, mark } = scene(Math.PI / 2);
    const from: RectPose = { x: 30, y: 40, width: 10, height: 10 };
    const moved = [ops.setPose<RectPose>({ id: group, from, to: { ...from, x: 50 }, label: 'Reflow' })];
    const out = landedDescendantOps({ scene: s, descriptorOf, startPoses: new Map(), label: 'Move' }, moved);
    expect(toOf(out, mark)).toEqual({ x: 50, y: 40, width: 10, height: 10 });
  });

  it('keeps a member where it sat on its envelope when the envelope lands in a scaled container', () => {
    const s = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    const box = s.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 100, transform: [2, 0, 0, 2] } });
    const from: RectPose = { x: 30, y: 40, width: 30, height: 10 };
    const group = s.add({ kind: 'group', layer: 'main', data: {}, pose: from, dependsOn: 'children', derivePose: unionOfChildren });
    s.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: { x: 30, y: 40, width: 10, height: 10 } });
    const mark = s.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: { x: 50, y: 40, width: 10, height: 10 } });
    const any = s as unknown as Scene<unknown, string, unknown>;
    const adapter = sceneViewPoseAdapter(any);
    const pc = any.composition;
    // The envelope's slot, a world pose, as the container stores it.
    const slot: RectPose = { x: 200, y: 200, width: 30, height: 10 };
    const to = rebaseLocalPose(adapter, slot, box, pc.compose, pc.decompose) as RectPose;
    const moved = [
      ops.setPose<RectPose>({ id: group, from, to, label: 'Drop' }),
      ops.reparent({ id: group, fromParentId: null, toParentId: box, label: 'Drop' }),
    ];
    const out = landedDescendantOps({ scene: any, descriptorOf, startPoses: new Map(), label: 'Move' }, moved);
    const world = pc.compose(composeChildFrame(adapter, box, pc.compose), toOf(out, mark)!) as RectPose;
    // 20 along the envelope from its corner, as it was before the drop, and not scaled with the container.
    expect(world.x).toBeCloseTo(220);
    expect(world.y).toBeCloseTo(200);
    expect(world.width * (poseLinearOf(world)?.[0] ?? 1)).toBeCloseTo(10);
  });

  it('measures a root caught mid-glide from its document pose, not the pose it was shown at', () => {
    const { s, group, mark } = scene(0);
    const doc: RectPose = { x: 30, y: 40, width: 10, height: 10 };
    const shown: RectPose = { ...doc, x: 35 };
    const moved = [ops.setPose<RectPose>({ id: group, from: doc, to: { ...doc, x: 60 }, label: 'Drop' })];
    const out = landedDescendantOps({
      scene: s, descriptorOf, startPoses: new Map([[group, shown]]), caught: new Map([[group, { dx: 5, dy: 0 }]]), label: 'Move',
    }, moved);
    expect(toOf(out, mark)).toEqual({ x: 60, y: 40, width: 10, height: 10 });
  });
});
