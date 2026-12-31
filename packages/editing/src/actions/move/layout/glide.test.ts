/** A drop's glide starts where the dragged node was let go, whatever the drop did to the frame and plane it lands in. */
import { describe, expect, it, vi } from 'vitest';
import { createScene, RECT_POSE_DESCRIPTOR, type PoseDescriptor, type ReflowTransition } from '@weasel-js/core/engine';
import type { RectPose, Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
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

  describe('a dragged group, let go at (100, 0) with a child at 10 inside it', () => {
    function dragged() {
      const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
      const at = (x: number): RectPose => ({ x, y: 0, width: 50, height: 50 });
      const group = scene.add({ kind: 'group', layer: 'main', data: {}, pose: at(0) });
      const child = scene.add({ kind: 'mark', layer: 'main', parent: group, data: {}, pose: box(10, 10) });
      const any = scene as unknown as Scene<unknown, string, unknown>;
      const session = {
        // The child is itself dragged, and named ahead of the group that holds it.
        scene: any, pc: any.composition, caught: new Map(), carried: new Set([child]), startPoses: new Map([[child, box(10, 10)], [group, at(0)]]),
        descriptorOf: () => RECT_POSE_DESCRIPTOR as PoseDescriptor<unknown>,
      } as unknown as MoveSession;
      const settle = vi.fn();
      const released = releasedPoses(session, new Map<NodeId, unknown>([[child, box(10, 10)], [group, at(100)]]));
      const land = () => landReleased(session, { settle } as unknown as ReflowTransition, released);
      return { scene, group, at, settle, land };
    }

    it('leaves the child where it is in the group once the group lands there', () => {
      const { scene, group, at, settle, land } = dragged();
      scene.setPose(group, at(100));
      land();
      expect(settle.mock.calls).toEqual([[group, { from: at(100) }]]);
    });

    it('lets the child ride the group home when the drag is canceled', () => {
      const { group, at, settle, land } = dragged();
      land();
      expect(settle.mock.calls).toEqual([[group, { from: at(100) }]]);
    });
  });
});
