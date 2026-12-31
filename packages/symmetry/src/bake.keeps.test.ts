import { describe, expect, it } from 'vitest';
import {
  asNodeId, createScene, ownClipOf, RECT_POSE_COMPOSITION, RIGID_POSE_COMPOSITION, worldPoseOf, type RectPose,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { boundsOfPath, pathFromD, rectPath } from '@weasel-js/geom';
import { bakeSymmetry } from './bake';
import { createSymmetry } from './controller';
import { symmetryGroupSpec } from './group';
import { symmetryRegistry } from './group';
import { VERTICAL_AXIS } from './kinds';

function setup() {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
  const sym = createSymmetry(scene as never);
  const group = sym.create({ center: { x: 0, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
  scene.add({
    kind: 'mark', layer: 'main', parent: group, id: asNodeId('sq'),
    pose: { x: 20, y: 10, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
  });
  return { scene, group };
}

describe('bakeSymmetry, beside nodes that derive from the group', () => {
  it('keeps a node outside the group that derives from it, pointed at the replacement', () => {
    const { scene, group } = setup();
    const note = scene.add({
      kind: 'mark', layer: 'main', id: asNodeId('note'), pose: { x: 0, y: 0, width: 5, height: 5 }, data: {},
      dependsOn: [group], derivePose: ((n: { pose: RectPose }) => n.pose) as never,
    });
    const baked = bakeSymmetry(scene as never, group)!.group;
    expect(scene.get(note)?.dependsOn).toEqual([baked]);
  });
});

describe('bakeSymmetry, under a singular frame', () => {
  it('refuses, changing nothing, when a node it holds would lose its place', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: symmetryRegistry, composition: RIGID_POSE_COMPOSITION,
    });
    const flat = scene.add({
      kind: 'group', layer: 'main', id: asNodeId('flat'), pose: { x: 0, y: 0, width: 0, height: 0, transform: [0, 0, 0, 1] } as RectPose, data: {},
    });
    const group = createSymmetry(scene as never).create({ center: { x: 0, y: 100 }, parent: flat });
    const mark = scene.add({ kind: 'mark', layer: 'main', parent: group, pose: { x: 0, y: 20, width: 10, height: 10 }, data: {} });
    expect(() => bakeSymmetry(scene as never, group)).toThrow(/singular/);
    expect(scene.get(group)).toBeDefined();
    expect(scene.get(mark)).toMatchObject({ parent: group, pose: { x: 0, y: 20 } });
  });
});

describe('bakeSymmetry, on a scrolled group', () => {
  it('keeps the originals and their copies where they showed', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: symmetryRegistry, composition: RECT_POSE_COMPOSITION,
    });
    const group = createSymmetry(scene as never).create({ center: { x: 0, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
    scene.add({ kind: 'mark', layer: 'main', parent: group, id: asNodeId('sq'), pose: { x: 20, y: 10, width: 10, height: 10 }, data: {} });
    scene.scroll.set(group, { x: 0, y: 100 });
    const shown = (id: NodeId) => {
      const p = worldPoseOf(scene as never, id, 'shown') as RectPose;
      return { x: Math.round(p.x), y: Math.round(p.y) };
    };
    const before = shown(asNodeId('sq'));
    const baked = bakeSymmetry(scene as never, group)!.group;
    const [orig, copy] = scene.childrenOf(baked);
    expect(shown(orig!)).toEqual(before);
    expect(shown(copy!)).toEqual({ x: -before.x - 10, y: before.y });
  });
});

describe('bakeSymmetry, with a leaf on another parallax plane', () => {
  it('reports the leaf in skipped and makes no copy of it', () => {
    const scene = createScene<unknown, 'main' | 'near', RectPose>({
      systemLayers: [{ id: 'main' }, { id: 'near', parallax: { pan: 0.5 } }], registry: symmetryRegistry,
    });
    const group = createSymmetry(scene as never).create({ center: { x: 0, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
    scene.add({ kind: 'mark', layer: 'main', parent: group, id: asNodeId('sq'), pose: { x: 20, y: 10, width: 10, height: 10 }, data: {} });
    scene.add({ kind: 'mark', layer: 'near', parent: group, id: asNodeId('fg'), pose: { x: 40, y: 10, width: 10, height: 10 }, data: {} });
    const result = bakeSymmetry(scene as never, group)!;
    expect(result.skipped).toEqual(['fg']);
    expect(scene.childrenOf(result.group)).toHaveLength(3);
  });
});

describe('bakeSymmetry, on a clipped group', () => {
  const clipLeft = (pose: RectPose) => rectPath(pose.x - 100, pose.y - 100, 100, 200);
  const clipped = (clip: object) => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
    const group = scene.add({
      ...symmetryGroupSpec({ layer: 'main', center: { x: 0, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } }), ...clip,
    } as never);
    scene.add({ kind: 'mark', layer: 'main', parent: group, id: asNodeId('sq'), pose: { x: -30, y: 10, width: 60, height: 10 }, data: {} });
    return { scene, group };
  };

  it('bakes the originals and each copy into a group of its own, with the copy clipped through its reflection', () => {
    const { scene, group } = clipped({ clipFromPose: clipLeft });
    const baked = bakeSymmetry(scene as never, group)!.group;
    const plain = scene.get(baked)!;
    expect(plain.clipFromPose).toBeUndefined();
    const [home, copy] = scene.childrenOf(baked).map((c) => scene.get(c)!);
    expect(scene.childrenOf(baked)).toHaveLength(2);
    expect(home!.clipFromPose).toBe(clipLeft);
    expect(copy!.clipFromPose).toBeUndefined();
    expect(copy!.clip).toBe('outline');
    expect(boundsOfPath(ownClipOf(copy!, copy!.pose)!)).toEqual(rectPath(0, -100, 100, 200));
    expect(scene.childrenOf(home!.id)).toEqual(['sq']);
    expect(scene.childrenOf(copy!.id)).toHaveLength(1);
    expect(home!.pose).toMatchObject({ x: 0, y: 0, width: 0, height: 0 });

    expect(home!.dependsOn).toBeUndefined();
  });

  it('preserves an empty clip and omits an absent copy clip', () => {
    const empty = pathFromD('');
    const emptyCase = clipped({ clipFromPose: () => empty });
    const emptyGroup = bakeSymmetry(emptyCase.scene as never, emptyCase.group)!.group;
    const emptyCopy = emptyCase.scene.get(emptyCase.scene.childrenOf(emptyGroup)[1]!)!;
    expect(ownClipOf(emptyCopy, emptyCopy.pose)).toMatchObject({ kind: 'polygon', commands: new Uint8Array() });

    const noClip = clipped({ clip: 'outline', clipFromPose: () => null });
    const plain = bakeSymmetry(noClip.scene as never, noClip.group)!.group;
    const copy = noClip.scene.get(noClip.scene.childrenOf(plain)[1]!)!;
    expect(copy.kind).toBe('mark');
    expect(copy.clip).toBeUndefined();
  });

  it('puts an outline clip on each instance rather than on the whole', () => {
    const { scene, group } = clipped({ clip: 'outline' });
    const baked = bakeSymmetry(scene as never, group)!.group;
    expect(scene.get(baked)!.clip).toBeUndefined();
    expect(scene.childrenOf(baked).map((c) => scene.get(c)!.clip)).toEqual(['outline', 'outline']);
  });
});
