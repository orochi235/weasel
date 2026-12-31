/** A pasted group's members: moved with it, and on a layer the scene accepts under it. */
import { describe, expect, it } from 'vitest';
import { sceneToAdapter } from './sceneAdapter';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose, type Scene } from 'core/scene/types';
import { IDENTITY_POSE_COMPOSITION, RIGID_POSE_COMPOSITION } from 'core/scene/posing/composePose';

type D = { label: string };

function addAll<L extends string>(sc: Scene<D, L, RectPose>, created: readonly { id: string; kind: string; layer: L; parent: string | null; pose: RectPose; data: D }[]) {
  for (const n of created) sc.add({ id: n.id, kind: n.kind, layer: n.layer, parent: n.parent, pose: n.pose, data: n.data } as never);
}

describe('pasting a group', () => {
  it('moves its members with it in a scene that does not compose poses', () => {
    const sc = createScene<D, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION });
    const g = sc.add({ id: asNodeId('g'), kind: 'group', layer: 'main', data: { label: 'g' }, pose: { x: 0, y: 0, width: 50, height: 50 } });
    sc.add({ id: asNodeId('c'), kind: 'mark', layer: 'main', parent: g, data: { label: 'c' }, pose: { x: 10, y: 20, width: 5, height: 5 } });
    const adapter = sceneToAdapter(sc);
    const created = adapter.commitPaste(adapter.snapshotSelection(['g']), { dx: 12, dy: 12 });
    expect(created.find((n) => n.data.label === 'g')!.pose).toMatchObject({ x: 12, y: 12 });
    expect(created.find((n) => n.data.label === 'c')!.pose).toMatchObject({ x: 22, y: 32 });
  });

  it('lifts its members to the layer of a container on a higher layer it lands in', () => {
    const sc = createScene<D, 'low' | 'high', RectPose>({
      systemLayers: [{ id: 'low' }, { id: 'high' }], composition: RIGID_POSE_COMPOSITION,
    });
    sc.add({ id: asNodeId('box'), kind: 'group', layer: 'high', data: { label: 'box' }, pose: { x: 0, y: 0, width: 300, height: 300 } });
    const g = sc.add({ id: asNodeId('g'), kind: 'group', layer: 'low', data: { label: 'g' }, pose: { x: 0, y: 0, width: 50, height: 50 } });
    const h = sc.add({ id: asNodeId('h'), kind: 'group', layer: 'low', parent: g, data: { label: 'h' }, pose: { x: 0, y: 0, width: 20, height: 20 } });
    sc.add({ id: asNodeId('c'), kind: 'mark', layer: 'low', parent: h, data: { label: 'c' }, pose: { x: 1, y: 1, width: 5, height: 5 } });
    const adapter = sceneToAdapter(sc, { pasteInto: () => 'box' });
    const created = adapter.commitPaste(adapter.snapshotSelection(['g']), { dx: 0, dy: 0 });
    expect(created.map((n) => n.layer)).toEqual(['high', 'high', 'high']);
    expect(() => addAll(sc, created)).not.toThrow();
  });
});
