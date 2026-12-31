import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { mat3, poseFrameOf, transformPoint, type Path, type PolygonPath } from '@weasel-js/geom';
import { createScene } from '../../core/scene/scene';
import type { RectPose } from '../../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { Rig } from './bindRig';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '../../core/geometry/poseDescriptor';
import { placeSkeleton, rigFromNode, unplaceSkeleton, useRigNode } from './rigNode';
import type { Skin } from '@weasel-js/animator';
import { resolveSkeleton, type Skeleton, type SkeletonPose } from '@weasel-js/animator';

type Data = { skeleton?: Skeleton; skin?: Skin; joint?: string; path?: Path };

/** Joints relative to the rig node's box: the shoulder 0 in and 50 down, the elbow 50 along. */
const ARM: Skeleton = {
  joints: [
    { name: 'upper', parent: null, bind: { x: 0, y: 50, rotation: 0, scaleX: 1, scaleY: 1 } },
    { name: 'lower', parent: 'upper', bind: { x: 50, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } },
  ],
};
const SLEEVE: Skin = { upper: [1, 0, 0, 1], lower: [0, 1, 1, 0] };
const BOX: RectPose = { x: 100, y: 50, width: 100, height: 100 };

const rootAt = (skeleton: Skeleton) => mat3.transformPoint(resolveSkeleton(skeleton, {}).get('upper')!, 0, 0);

function rigScene(pose: RectPose = BOX) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const rig = scene.add({ kind: 'group', layer: 'main', pose, data: { skeleton: ARM } });
  const sleeve = scene.add({
    kind: 'mark', layer: 'main', parent: rig, pose: { x: 0, y: 45, width: 100, height: 10 },
    data: { path: { kind: 'rect', x: 100, y: 95, width: 100, height: 10 }, skin: SLEEVE },
  });
  const inner = scene.add({ kind: 'group', layer: 'main', parent: rig, pose: { ...BOX, x: 0, y: 0 }, data: {} });
  const hand = scene.add({
    kind: 'mark', layer: 'main', parent: inner, pose: { x: 90, y: 40, width: 20, height: 20 }, data: { joint: 'lower' },
  });
  const cuff = scene.add({
    kind: 'mark', layer: 'main', parent: rig, pose: { x: 80, y: 40, width: 5, height: 20 }, data: { joint: 'lower' },
  });
  return { scene, rig, sleeve, hand, cuff };
}

describe('rigFromNode', () => {
  it('places the skeleton at the node\'s box, leaving its joints as they are', () => {
    const { scene, rig } = rigScene();
    const { skeleton } = rigFromNode(scene, rig);
    expect(rootAt(skeleton)).toEqual([100, 100]);
    expect(skeleton.joints).toEqual(ARM.joints);
  });

  it('turns the root joints with a turned node', () => {
    const { scene, rig } = rigScene({ ...BOX, rotation: Math.PI / 2 });
    const root = resolveSkeleton(rigFromNode(scene, rig).skeleton, {}).get('upper')!;
    // (100, 100) a quarter turn about the box's center, (150, 100).
    expect(root[6]).toBeCloseTo(150, 4);
    expect(root[7]).toBeCloseTo(50, 4);
    expect(Math.atan2(root[1], root[0])).toBeCloseTo(Math.PI / 2, 6);
  });

  it('gathers skins and joint bindings from every node under it', () => {
    const { scene, rig, sleeve, hand, cuff } = rigScene();
    const parts = rigFromNode(scene, rig);
    expect(parts.skins).toEqual({ [sleeve]: SLEEVE });
    expect(parts.bindings).toEqual({ lower: [hand, cuff] });
  });

  it('leaves what is under a nested rig to that rig, and binds the nested rig node itself', () => {
    const { scene, rig, sleeve } = rigScene();
    const elbow = scene.add({ kind: 'group', layer: 'main', parent: rig, pose: { ...BOX, x: 0, y: 0 }, data: { skeleton: ARM, joint: 'lower' } });
    scene.add({
      kind: 'mark', layer: 'main', parent: elbow, pose: { x: 0, y: 45, width: 100, height: 10 },
      data: { path: { kind: 'rect', x: 100, y: 95, width: 100, height: 10 }, skin: SLEEVE },
    });
    const parts = rigFromNode(scene, rig);
    expect(Object.keys(parts.skins)).toEqual([sleeve]);
    expect(parts.bindings.lower).toContain(elbow);
  });

  it('gathers the skin of a node whose id is `__proto__` as its own entry', () => {
    const { scene, rig } = rigScene();
    scene.add({
      id: '__proto__' as NodeId, kind: 'mark', layer: 'main', parent: rig, pose: { x: 0, y: 45, width: 100, height: 10 },
      data: { path: { kind: 'rect', x: 100, y: 95, width: 100, height: 10 }, skin: SLEEVE },
    });
    const { skins } = rigFromNode(scene, rig);
    expect(Object.hasOwn(skins, '__proto__')).toBe(true);
    expect(Object.getPrototypeOf(skins)).toBe(Object.prototype);
  });

  it('throws on a node with no skeleton', () => {
    const { scene, sleeve } = rigScene();
    expect(() => rigFromNode(scene, sleeve)).toThrow(/has no skeleton/);
    expect(() => rigFromNode(scene, 'nope' as never)).toThrow(/which the scene lacks/);
  });
});

describe('placeSkeleton and unplaceSkeleton', () => {
  const TURNED: Skeleton = { joints: [{ ...ARM.joints[0], bind: { ...ARM.joints[0].bind, rotation: Math.PI / 4 } }, ARM.joints[1]] };

  it.each<[string, RectPose]>([
    ['turned', { ...BOX, rotation: 0.7 }],
    ['stretched', { ...BOX, transform: [2, 0, 0, 1] }],
    ['mirrored', { ...BOX, transform: [-1, 0, 0, 1] }],
    ['turned and skewed', { ...BOX, rotation: 0.7, transform: [1, 0.2, 0.5, 1] }],
  ])('put every joint of a %s node\'s skeleton where the node\'s frame draws it, posed or not, and undo it', (_what, pose) => {
    const placed = placeSkeleton(TURNED, pose);
    for (const by of [{}, { upper: { x: 3, rotation: 0.4 } }, { lower: { rotation: 1 } }] as SkeletonPose[]) {
      const local = resolveSkeleton(TURNED, by);
      for (const [name, m] of resolveSkeleton(placed, by)) {
        const [x, y] = mat3.transformPoint(local.get(name)!, 10, 20);
        const want = transformPoint(poseFrameOf(pose)!, BOX.x + x, BOX.y + y);
        mat3.transformPoint(m, 10, 20).forEach((v, i) => expect(v).toBeCloseTo(want[i]!, 6));
      }
    }
    expect(unplaceSkeleton(placed, pose)).toEqual(TURNED);
  });

  it('keeps a skeleton given in the scene\'s space, or placed by another pose, where it is', () => {
    const pose = { ...BOX, rotation: 0.7 };
    for (const skeleton of [TURNED, placeSkeleton(TURNED, { ...BOX, x: 7, rotation: 0.2 })]) {
      const back = unplaceSkeleton(skeleton, pose);
      expect(back.frame).toBeUndefined();
      const want = resolveSkeleton(skeleton, {});
      for (const [name, m] of resolveSkeleton(placeSkeleton(back, pose), {})) {
        m.forEach((v, i) => expect(v).toBeCloseTo(want.get(name)![i]!, 6));
      }
    }
  });

  it('read the frame of a pose only its descriptor can read', () => {
    interface Nested { box: { x: number; y: number; width: number; height: number }; angle: number }
    const descriptor: PoseDescriptor<Nested> = {
      getBounds: (p) => p.box,
      remapBounds: (p) => p,
      fromBounds: (box) => ({ box, angle: 0 }),
      getRotation: (p) => p.angle,
    };
    const nested = placeSkeleton(TURNED, { box: BOX, angle: 0.7 }, descriptor);
    expect(nested).toEqual(placeSkeleton(TURNED, { ...BOX, rotation: 0.7 }));
    expect(unplaceSkeleton(nested, { box: BOX, angle: 0.7 }, descriptor)).toEqual(TURNED);
  });
});

describe('useRigNode', () => {
  function mount(scene: ReturnType<typeof rigScene>['scene'], node: ReturnType<typeof rigScene>['rig']) {
    const seen: Rig[] = [];
    function Probe() {
      seen.push(useRigNode({ scene, node }));
      return null;
    }
    return { seen, ...render(<Probe />) };
  }

  it('skins the paths under the node', () => {
    const { scene, rig, sleeve } = rigScene();
    const { seen } = mount(scene, rig);
    seen[0].pose({ lower: { rotation: Math.PI / 2 } });
    const path = scene.overrides.read(sleeve)?.path as PolygonPath;
    // In the rig node's frame, as the sleeve is stored.
    expect(Array.from(path.coords, Math.round)).toEqual([0, 45, 55, 100, 45, 100, 0, 55]);
  });

  it('keeps its rig through an edit elsewhere, and binds again when what it read changes', () => {
    const { scene, rig, sleeve } = rigScene();
    const { seen } = mount(scene, rig);
    act(() => { scene.add({ kind: 'mark', layer: 'main', pose: BOX, data: {} }); });
    expect(seen[seen.length - 1]).toBe(seen[0]);
    act(() => { scene.update(sleeve, { data: { ...scene.get(sleeve)!.data, skin: { upper: [1, 1, 1, 1] } } }); });
    expect(seen[seen.length - 1]).not.toBe(seen[0]);
    act(() => { scene.setPose(rig, { ...BOX, x: 300 }); });
    expect(rootAt(seen[seen.length - 1].skeleton)[0]).toBe(300);
  });
  it('leaves out, with a warning, a node naming a joint the skeleton no longer has', () => {
    const { scene, rig, sleeve, hand } = rigScene();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { seen } = mount(scene, rig);
    const renamed: Skeleton = { joints: [ARM.joints[0], { ...ARM.joints[1], name: 'fore' }] };
    act(() => { scene.update(rig, { data: { skeleton: renamed } }); });
    const latest = seen[seen.length - 1];
    expect(latest.skeleton.joints[1].name).toBe('fore');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(`${hand} → lower`));
    // The sleeve bends by the joint it still names.
    latest.pose({ upper: { rotation: Math.PI / 2 } });
    expect(scene.overrides.read(sleeve)?.path).toBeDefined();
    warn.mockRestore();
  });

  it('places the skeleton by a new descriptor when it is given one', () => {
    const { scene, rig } = rigScene();
    const shifted: PoseDescriptor<RectPose> = {
      ...(RECT_POSE_DESCRIPTOR as PoseDescriptor<RectPose>),
      getBounds: (p) => ({ ...p, x: p.x + 10 }),
    };
    const seen: Rig[] = [];
    function Probe({ descriptor }: { descriptor: PoseDescriptor<RectPose> }) {
      seen.push(useRigNode({ scene, node: rig, descriptor }));
      return null;
    }
    const { rerender } = render(<Probe descriptor={RECT_POSE_DESCRIPTOR as PoseDescriptor<RectPose>} />);
    expect(rootAt(seen[seen.length - 1].skeleton)[0]).toBe(100);
    rerender(<Probe descriptor={shifted} />);
    expect(rootAt(seen[seen.length - 1].skeleton)[0]).toBe(110);
  });

  it('keeps its rig while its node is deleted, and reads it again when an undo brings it back', () => {
    const { scene, rig } = rigScene();
    const { seen } = mount(scene, rig);
    act(() => { scene.remove(rig); });
    expect(seen[seen.length - 1]).toBe(seen[0]);
    act(() => { scene.undo(); });
    expect(rootAt(seen[seen.length - 1].skeleton)[0]).toBe(100);
  });

  it('keeps its rig while its node is flattened, and goes on once it is not', () => {
    const { scene, rig, hand } = rigScene();
    const { seen } = mount(scene, rig);
    act(() => { scene.setPose(rig, { ...BOX, transform: [1, 0, 0, 0] }); });
    expect(seen[seen.length - 1]).toBe(seen[0]);
    act(() => { scene.undo(); });
    act(() => { seen[seen.length - 1].pose({ lower: { rotation: 1 } }); });
    expect(scene.overrides.has(hand)).toBe(true);
  });

  it('leaves out, with a warning, a skinned node with no path to bend', () => {
    const { scene, rig, sleeve } = rigScene();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bare = scene.add({ kind: 'mark', layer: 'main', parent: rig, pose: BOX, data: { skin: SLEEVE } });
    const { seen } = mount(scene, rig);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(bare));
    seen[0].pose({ lower: { rotation: Math.PI / 2 } });
    expect(scene.overrides.read(sleeve)?.path).toBeDefined();
    expect(scene.overrides.read(bare)).toBeUndefined();
    warn.mockRestore();
  });
});
