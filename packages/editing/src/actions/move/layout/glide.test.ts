/** A drop's glide starts where the dragged node was let go, whatever the drop did to the frame and plane it lands in. */
import { describe, expect, it, vi } from 'vitest';
import { createScene, RECT_POSE_DESCRIPTOR, type PoseDescriptor, type ReflowTransition } from '@weasel-js/core/engine';
import type { NodeId, RectPose, Scene } from '@weasel-js/core';
import type { MoveSession } from '../session';
import { landReleased, releasedPoses } from './glide';

const box = (x: number, y: number): RectPose => ({ x, y, width: 10, height: 10 });

function setup(view?: unknown) {
  const scene = createScene<object, 'main' | 'far', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'far' }] });
  const container = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 100 } });
  const n = scene.add({ kind: 'mark', layer: 'main', parent: container, data: {}, pose: box(10, 10) });
  const any = scene as unknown as Scene<unknown, string, unknown>;
  const session = {
    scene: any, pc: any.composition, view, caught: new Map(), carried: new Set<NodeId>(), startPoses: new Map([[n, box(10, 10)]]),
    descriptorOf: () => RECT_POSE_DESCRIPTOR as PoseDescriptor<unknown>,
  } as unknown as MoveSession;
  const settle = vi.fn();
  const reflow = { settle } as unknown as ReflowTransition;
  // Let go at (30, 10) in the container's frame.
  const released = releasedPoses(session, new Map([[n as NodeId, box(30, 10)]]));
  return { scene, container, n, session, reflow, settle, released };
}

describe('landReleased', () => {
  it('starts a node back in the same parent from its release pose in world when the drop moved that parent', () => {
    const { scene, container, n, session, reflow, settle, released } = setup();
    scene.setPose(container, { x: 50, y: 0, width: 100, height: 100 });
    landReleased(session, reflow, released);
    expect(settle).toHaveBeenCalledWith(n, { from: box(-20, 10) });
  });

  it('carries the release pose into the plane of the layer the drop moved the node to', () => {
    const view = { planeOf: (layer: string) => (layer === 'far' ? { scale: { x: 0.5, y: 0.5 }, offset: { x: 0, y: 0 } } : null) };
    const { scene, n, session, reflow, settle, released } = setup(view);
    scene.move(n, null);
    scene.setLayer(n, 'far');
    landReleased(session, reflow, released);
    expect(settle).toHaveBeenCalledWith(n, { from: { x: 15, y: 5, width: 5, height: 5 } });
  });

  it('leaves what a dragged frame carries to glide with the frame', () => {
    const { scene, container, n, session, reflow, settle } = setup();
    (session.startPoses as Map<NodeId, unknown>).set(container, scene.get(container)!.pose);
    (session.carried as Set<NodeId>).add(n);
    const at = { x: 40, y: 0, width: 100, height: 100 };
    const released = releasedPoses(session, new Map<NodeId, unknown>([[container, at], [n, box(10, 10)]]));
    landReleased(session, reflow, released);
    expect(settle.mock.calls).toEqual([[container, { from: at }]]);
  });
});
