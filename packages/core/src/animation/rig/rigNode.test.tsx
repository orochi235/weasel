import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import type { Path, PolygonPath } from '@weasel-js/geom';
import { createScene } from '../../core/scene/scene';
import type { NodeId, RectPose } from '../../core/scene/types';
import type { Rig } from './bindRig';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '../../core/geometry/poseDescriptor';
import { placeSkeleton, rigFromNode, unplaceSkeleton, useRigNode } from './rigNode';
import type { Skin } from '@weasel-js/animator';
import type { Skeleton } from '@weasel-js/animator';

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
  it('places the skeleton at the node\'s box, leaving child joints as they are', () => {
    const { scene, rig } = rigScene();
    const { skeleton } = rigFromNode(scene, rig);
    expect(skeleton.joints[0].bind).toMatchObject({ x: 100, y: 100, rotation: 0 });
    expect(skeleton.joints[1]).toBe(ARM.joints[1]);
  });

  it('turns the root joints with a turned node', () => {
    const { scene, rig } = rigScene({ ...BOX, rotation: Math.PI / 2 });
    const root = rigFromNode(scene, rig).skeleton.joints[0].bind;
    // (100, 100) a quarter turn about the box's center, (150, 100).
    expect(root.x).toBeCloseTo(150, 4);
    expect(root.y).toBeCloseTo(50, 4);
    expect(root.rotation).toBeCloseTo(Math.PI / 2, 6);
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

describe('unplaceSkeleton', () => {
  it('undoes placeSkeleton, turned node included', () => {
    const pose = { ...BOX, rotation: 0.7 };
    const back = unplaceSkeleton(placeSkeleton(ARM, pose), pose);
    expect(back.joints[0].bind.x).toBeCloseTo(0, 4);
    expect(back.joints[0].bind.y).toBeCloseTo(50, 4);
    expect(back.joints[0].bind.rotation).toBeCloseTo(0, 6);
    expect(back.joints[1]).toBe(ARM.joints[1]);
  });

  it('mirrors a root joint\'s turn with a node mirrored by its transform, and undoes it', () => {
    const pose = { ...BOX, transform: [-1, 0, 0, 1] as const };
    const turned = { joints: [{ ...ARM.joints[0], bind: { ...ARM.joints[0].bind, rotation: 0.3 } }, ARM.joints[1]] };
    const root = placeSkeleton(turned, pose).joints[0].bind;
    // The bone's +x axis, turned 0.3, drawn through x → -x.
    const angle = root.rotation;
    expect(Math.cos(angle) * root.scaleX).toBeCloseTo(-Math.cos(0.3), 6);
    expect(Math.sin(angle) * root.scaleX).toBeCloseTo(Math.sin(0.3), 6);
    expect(root.scaleX * root.scaleY).toBeCloseTo(-1, 6);
    const back = unplaceSkeleton(placeSkeleton(turned, pose), pose).joints[0].bind;
    expect(back.rotation).toBeCloseTo(0.3, 6);
    expect(back.scaleX).toBeCloseTo(1, 6);
    expect(back.scaleY).toBeCloseTo(1, 6);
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
    expect(seen[seen.length - 1].skeleton.joints[0].bind.x).toBe(300);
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
    expect(seen[seen.length - 1].skeleton.joints[0].bind.x).toBe(100);
    rerender(<Probe descriptor={shifted} />);
    expect(seen[seen.length - 1].skeleton.joints[0].bind.x).toBe(110);
  });

  it('keeps its rig while its node is deleted, and reads it again when an undo brings it back', () => {
    const { scene, rig } = rigScene();
    const { seen } = mount(scene, rig);
    act(() => { scene.remove(rig); });
    expect(seen[seen.length - 1]).toBe(seen[0]);
    act(() => { scene.undo(); });
    expect(seen[seen.length - 1].skeleton.joints[0].bind.x).toBe(100);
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
