/** A child a layout leaves out of its result keeps its world pose when the result resizes the container. */
import { describe, expect, it } from 'vitest';
import { createScene } from '../scene';
import { RIGID_POSE_COMPOSITION, composeWorldPose, type PoseAdapter } from '../posing/composePose';
import { scenePoseAdapter } from '../store/scenePoseAdapter';
import { asNodeId, type RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';
import type { ContainerBounds, LayoutStrategy } from '../../../layout/types';

/** Places each arrival at the container's corner and moves the container to `to(bounds)`, placing no other child. */
function regrow(to: (b: ContainerBounds) => ContainerBounds): LayoutStrategy<RectPose> {
  return {
    snap: { pickTarget: () => null },
    getDropTargets: () => [],
    reflowPoses: () => new Map(),
    commitDrop: () => [],
    childPoses: () => new Map(),
    arrive: (container, _children, joined) => ({
      poses: new Map([...joined].map((id) => [id, { x: container.bounds.x, y: container.bounds.y, width: 5, height: 5 }])),
      bounds: to(container.bounds),
    }),
  };
}

const C = asNodeId('C');
const near = (got: RectPose, want: RectPose): void => {
  for (const k of ['x', 'y', 'width', 'height'] as const) expect(got[k]).toBeCloseTo(want[k], 9);
  expect(got.rotation ?? 0).toBeCloseTo(want.rotation ?? 0, 9);
};

const K = asNodeId('K');
const E = asNodeId('E');

function setup(rotation: number, to: (b: ContainerBounds) => ContainerBounds, envelope = false) {
  const zero = { x: 0, y: 0, width: 0, height: 0 };
  const scene = createScene<null, 'l', RectPose>({
    systemLayers: [{ id: 'l' }],
    composition: RIGID_POSE_COMPOSITION,
    initial: [
      { id: C, kind: 'group', layer: 'l', pose: { x: 100, y: 100, width: 100, height: 50, rotation }, data: null, layout: regrow(to) },
      ...(envelope ? [{
        id: E, kind: 'group' as const, layer: 'l' as const, pose: zero, data: null, parent: C,
        dependsOn: 'children' as const, derivePose: (_n: unknown, deps: readonly ({ pose: RectPose } | undefined)[]) => deps[0]?.pose ?? null,
      }] : []),
      { id: K, kind: 'mark', layer: 'l', pose: { x: 10, y: 10, width: 5, height: 5 }, data: null, parent: envelope ? E : C },
    ],
  });
  const doc = () => scenePoseAdapter(scene) as PoseAdapter<RectPose>;
  const worldOf = (id: NodeId) => composeWorldPose(doc(), id, RIGID_POSE_COMPOSITION.compose);
  return { scene, kept: K, worldOf, arrive: () => scene.add({ kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 5, height: 5 }, data: null, parent: C }) };
}

describe('a child a layout leaves out of its result', () => {
  it.each([
    ['upright, its origin moved', 0, (b: ContainerBounds) => ({ ...b, x: b.x - 20, width: b.width + 20 })],
    ['turned a quarter, grown at its corner', Math.PI / 2, (b: ContainerBounds) => ({ ...b, width: b.width + 20 })],
  ])('keeps its world pose in a container %s', (_name, rotation, to) => {
    const { scene, kept, worldOf, arrive } = setup(rotation, to);
    const before = worldOf(kept);
    arrive();
    expect(scene.get(C)!.pose.width).toBe(120);
    near(worldOf(kept), before);
  });

  it('keeps the world pose of an envelope child\'s members', () => {
    const { scene, kept, worldOf, arrive } = setup(Math.PI / 2, (b) => ({ ...b, width: b.width + 20 }), true);
    const before = worldOf(kept);
    arrive();
    expect(scene.get(C)!.pose.width).toBe(120);
    near(worldOf(kept), before);
  });
});

it('keeps both empty and filled envelopes’ stored fallback poses in world space', () => {
  const { scene, worldOf, arrive } = setup(0, (b) => ({ ...b, x: b.x - 20, width: b.width + 20 }), true);
  const empty = scene.add({
    kind: 'group', layer: 'l', pose: { x: 7, y: 8, width: 9, height: 10 }, parent: C,
    data: null, dependsOn: 'children', derivePose: () => null,
  });
  const fallback = scene.get(E)!.pose;
  const expected = RIGID_POSE_COMPOSITION.compose(worldOf(C), fallback);
  const emptyBefore = worldOf(empty);
  arrive();
  near(worldOf(empty), emptyBefore);
  scene.remove(K);
  near(worldOf(E), expected);
});
