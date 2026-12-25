import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { Action, ActionDeps, InvocationCtx } from '@weasel-js/routing';
import type { RenderLayer } from '@weasel-js/core';
import { createScene } from '@weasel-js/core';
import type { NodeId, RectPose } from '@weasel-js/core';
import { jointPositions } from '@weasel-js/animator';
import { placeSkeleton } from '@weasel-js/core';
import type { Skin } from '@weasel-js/animator';
import type { Skeleton } from '@weasel-js/animator';
import { createRigEditState } from './rigEditState';
import { useBoneTool } from './useBoneTool';
import { JOINT_RADIUS_PX } from './boneOverlay';
import { boundsOfPath } from '@weasel-js/geom';
import { KitSettingsProvider, type KitSettingsOverrides } from '@weasel-js/react';
import type { ReactNode } from 'react';

type Data = { skeleton?: Skeleton; skin?: Skin; joint?: string; label?: string };

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const MODS = { alt: false, ctrl: false, meta: false, shift: false };

function setup(settings?: KitSettingsOverrides, pose: RectPose = { x: 100, y: 100, width: 200, height: 100 }) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const rig = scene.add({ kind: 'group', layer: 'main', pose, data: { label: 'arm' } });
  const sleeve = scene.add({
    kind: 'mark', layer: 'main', parent: rig, pose: { x: 0, y: 0, width: 10, height: 10 },
    data: { skin: { joint: [1, 0], joint2: [0, 1] } },
  });
  let target: NodeId | null = rig;
  const state = createRigEditState();
  const { result } = renderHook(() => useBoneTool({ scene: scene as never, rig: () => target, state }), {
    ...(settings ? { wrapper: ({ children }: { children: ReactNode }) => <KitSettingsProvider value={settings}>{children}</KitSettingsProvider> } : {}),
  });
  let view = VIEW;
  const deps = { view: { get: () => view, set: () => {} } } as unknown as ActionDeps;
  const setView = (next: typeof VIEW) => { view = next; };
  const actionOf = (id: string): Action => {
    const a = (result.current.actions ?? []).find((x) => x.id === id);
    if (!a) throw new Error(`${id} not declared on the tool`);
    return a;
  };
  const ctx = (x: number, y: number, from = { x, y }): InvocationCtx => ({
    world: { x, y }, screen: { x, y }, modifiers: MODS, deps,
    drag: { start: from, current: { x, y }, delta: { x: x - from.x, y: y - from.y } },
  });
  /** Press at `from`, move to `to`, and release or cancel. */
  const drag = (from: [number, number], to: [number, number], reason: 'commit' | 'cancel' = 'commit', peek?: () => void) => {
    const invoker = actionOf('bone.shape').invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('bone.shape is not ongoing');
    const handle = invoker.start(ctx(from[0], from[1]), undefined);
    handle.onMove?.(ctx(to[0], to[1], { x: from[0], y: from[1] }));
    peek?.();
    handle.onEnd?.({ ...ctx(to[0], to[1]), deps: {} as ActionDeps }, reason);
    return handle;
  };
  const fire = (id: string, params?: Record<string, unknown>): boolean => {
    const action = actionOf(id);
    if (action.enabled && action.enabled(deps) !== true) return false;
    if (action.invoker?.timing !== 'immediate') throw new Error(`${id} is not immediate`);
    action.invoker.run(deps, params);
    return true;
  };
  const joints = (): [string, number, number][] => {
    const node = scene.get(rig)!;
    const skeleton = node.data.skeleton;
    if (!skeleton) return [];
    return [...jointPositions(placeSkeleton(skeleton, node.pose))].map(([n, p]) => [n, Math.round(p.x), Math.round(p.y)]);
  };
  const painted = () => (result.current.overlay as RenderLayer<unknown>).draw(undefined, VIEW, { width: 400, height: 400, dpr: 1 });
  return {
    scene, rig, sleeve, state, drag, fire, joints, painted, setView, setTarget: (id: NodeId | null) => { target = id; },
    tool: () => result.current,
  };
}

describe('useBoneTool', () => {
  it('sizes its joint dots from targets.boneJointRadiusPx, else JOINT_RADIUS_PX', () => {
    const jointWidths = (t: ReturnType<typeof setup>) => t.painted()
      .flatMap((c) => (c.kind === 'path' && c.fill ? [boundsOfPath(c.path).width] : []));
    const plain = setup();
    plain.drag([120, 150], [200, 150]);
    expect(new Set(jointWidths(plain))).toEqual(new Set([2 * JOINT_RADIUS_PX]));
    const set = setup({ targets: { boneJointRadiusPx: 7 } });
    set.drag([120, 150], [200, 150]);
    expect(new Set(jointWidths(set))).toEqual(new Set([14]));
  });

  it('repaints its overlay when the joint radius kit setting changes', () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const rig = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    let radius = 4;
    const { result, rerender } = renderHook(() => useBoneTool({ scene: scene as never, rig: () => rig }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <KitSettingsProvider value={{ targets: { boneJointRadiusPx: radius } }}>{children}</KitSettingsProvider>
      ),
    });
    let repaints = 0;
    const off = (result.current.overlay as RenderLayer<unknown>).subscribe!(() => { repaints++; });
    radius = 9;
    rerender();
    expect(repaints).toBeGreaterThan(0);
    off();
  });

  it('draws a first bone from the press to the release, kept relative to the node\'s box', () => {
    const t = setup();
    t.drag([120, 150], [200, 150]);
    expect(t.joints()).toEqual([['joint', 120, 150], ['joint2', 200, 150]]);
    expect(t.scene.get(t.rig)!.data.skeleton!.joints[0].bind).toMatchObject({ x: 20, y: 50 });
    expect(t.scene.get(t.rig)!.data.label).toBe('arm');
    expect(t.state.active()).toBe('joint2');
  });

  it('draws where it is pressed on a node turned, skewed, and mirrored', () => {
    const t = setup(undefined, { x: 100, y: 100, width: 200, height: 100, rotation: 0.6, transform: [-1.5, 0.2, 0.4, 1] });
    t.drag([120, 150], [200, 150]);
    t.drag([120, 150], [130, 170]);
    expect(t.joints()).toEqual([['joint', 130, 170], ['joint2', 210, 170]]);
    expect(t.scene.get(t.rig)!.data.skeleton!.frame).toBeUndefined();
  });

  it('draws nothing on a node flattened to a line', () => {
    const t = setup(undefined, { x: 100, y: 100, width: 200, height: 100, transform: [1, 0, 0, 0] });
    const shape = t.tool().actions!.find((a) => a.id === 'bone.shape')!;
    expect(shape.enabled!({} as ActionDeps)).not.toBe(true);
  });

  it('draws the next bone from the active joint, wherever the press lands', () => {
    const t = setup();
    t.drag([120, 150], [200, 150]);
    t.drag([300, 300], [260, 180]);
    expect(t.joints()).toEqual([['joint', 120, 150], ['joint2', 200, 150], ['joint3', 260, 180]]);
    expect(t.scene.get(t.rig)!.data.skeleton!.joints[2].parent).toBe('joint2');
  });

  it('moves a pressed joint by the drag, carrying the joints under it, as one undo entry', () => {
    const t = setup();
    t.drag([120, 150], [200, 150]);
    t.drag([123, 152], [133, 172]);
    expect(t.joints()).toEqual([['joint', 130, 170], ['joint2', 210, 170]]);
    expect(t.state.active()).toBe('joint');
    t.scene.undo();
    expect(t.joints()).toEqual([['joint', 120, 150], ['joint2', 200, 150]]);
  });

  it('commits a drag whose tool was deactivated before its release', () => {
    const t = setup();
    t.drag([120, 150], [200, 150], 'commit', () => t.tool().onDeactivate?.());
    expect(t.joints()).toEqual([['joint', 120, 150], ['joint2', 200, 150]]);
  });

  it('adds no bone for a drag from empty canvas that ends back at its press', () => {
    const t = setup();
    t.drag([120, 150], [120, 150]);
    expect(t.joints()).toEqual([]);
    t.drag([120, 150], [200, 150]);
    t.drag([300, 300], [300, 300]);
    expect(t.joints()).toEqual([['joint', 120, 150], ['joint2', 200, 150]]);
    expect(t.state.active()).toBe('joint2');
  });

  it('writes no undo entry for a joint dragged back to where it started', () => {
    const t = setup(undefined, { x: 100, y: 100, width: 200, height: 100, rotation: 0.3 });
    t.drag([120, 150], [200, 150]);
    const before = t.scene.get(t.rig)!.data;
    t.drag([120, 150], [120, 150]);
    expect(t.scene.get(t.rig)!.data).toBe(before);
    expect(t.state.active()).toBe('joint');
    t.scene.undo();
    expect(t.scene.get(t.rig)!.data.skeleton).toBeUndefined();
  });

  it('shows the bone being drawn, and leaves the document alone on a cancel', () => {
    const t = setup();
    let during = 0;
    t.drag([120, 150], [200, 150], 'cancel', () => { during = t.painted().length; });
    // One bone and two joints.
    expect(during).toBe(3);
    expect(t.painted()).toEqual([]);
    expect(t.scene.get(t.rig)!.data.skeleton).toBeUndefined();
    expect(t.state.active()).toBeNull();
  });

  it('picks the joint under a click and clears on a click elsewhere', () => {
    const t = setup();
    t.drag([120, 150], [200, 150]);
    t.fire('bone.pick', { press: { x: 118, y: 151 } });
    expect(t.state.active()).toBe('joint');
    t.fire('bone.pick', { press: { x: 300, y: 300 } });
    expect(t.state.active()).toBeNull();
  });

  it('picks a joint within its reach on screen under a view scaled unevenly', () => {
    const t = setup();
    t.drag([120, 150], [200, 150]);
    t.setView({ x: 0, y: 0, scale: { x: 4, y: 1 } });
    // 3 across is 12 px on screen, past the reach; 8 down is 8 px, within it.
    t.fire('bone.pick', { press: { x: 123, y: 150 } });
    expect(t.state.active()).toBeNull();
    t.fire('bone.pick', { press: { x: 120, y: 158 } });
    expect(t.state.active()).toBe('joint');
  });

  it('removes the active joint with those under it and their weights, as one undo entry', () => {
    const t = setup();
    t.drag([120, 150], [200, 150]);
    t.drag([0, 0], [260, 180]);
    t.state.setActive('joint2');
    expect(t.fire('bone.remove')).toBe(true);
    expect(t.joints()).toEqual([['joint', 120, 150]]);
    // The point only joint2 weighed goes to its surviving parent, so it moves with the rest.
    expect(t.scene.get(t.sleeve)!.data.skin).toEqual({ joint: [1, 1] });
    expect(t.state.active()).toBe('joint');
    t.scene.undo();
    expect(t.joints()).toHaveLength(3);
    expect(t.scene.get(t.sleeve)!.data.skin).toEqual({ joint: [1, 0], joint2: [0, 1] });
  });

  it('leaves the points of a removed root unweighted, with no joint left to take them, and undoes it', () => {
    const t = setup();
    t.drag([120, 150], [200, 150]);
    t.state.setActive('joint');
    t.fire('bone.remove');
    expect(t.joints()).toEqual([]);
    expect(t.scene.get(t.sleeve)!.data.skin).toEqual({});
    t.scene.undo();
    expect(t.scene.get(t.sleeve)!.data.skin).toEqual({ joint: [1, 0], joint2: [0, 1] });
  });

  it('unbinds a node riding a removed joint whole, so a bone drawn later under that name does not take it', () => {
    const t = setup();
    t.drag([120, 150], [200, 150]);
    t.drag([0, 0], [260, 180]);
    const cuff = t.scene.add({ kind: 'mark', layer: 'main', parent: t.rig, pose: { x: 0, y: 0, width: 5, height: 5 }, data: { joint: 'joint3', label: 'cuff' } });
    t.state.setActive('joint2');
    t.fire('bone.remove');
    expect(t.scene.get(cuff)!.data).toEqual({ label: 'cuff' });
    t.scene.undo();
    expect(t.scene.get(cuff)!.data).toEqual({ joint: 'joint3', label: 'cuff' });
  });

  it('leaves the skins and bindings under a nested rig alone when removing a joint of the same name', () => {
    const t = setup();
    t.drag([120, 150], [200, 150]);
    const inner = t.scene.add({
      kind: 'group', layer: 'main', parent: t.rig, pose: { x: 0, y: 0, width: 10, height: 10 },
      data: { skeleton: { joints: [{ name: 'joint2', parent: null, bind: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } }] } },
    });
    const cuff = t.scene.add({ kind: 'mark', layer: 'main', parent: inner, pose: { x: 0, y: 0, width: 5, height: 5 }, data: { joint: 'joint2', skin: { joint2: [1] } } });
    t.state.setActive('joint2');
    t.fire('bone.remove');
    expect(t.scene.get(t.sleeve)!.data.skin).toEqual({ joint: [1, 1] });
    expect(t.scene.get(cuff)!.data).toEqual({ joint: 'joint2', skin: { joint2: [1] } });
  });

  it('does not carry the active joint to another rig whose joints share its name', () => {
    const t = setup();
    t.drag([120, 150], [200, 150]);
    expect(t.state.active()).toBe('joint2');
    const other = t.scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 }, data: { skeleton: t.scene.get(t.rig)!.data.skeleton } });
    t.setTarget(other);
    expect(t.fire('bone.remove')).toBe(false);
    t.setTarget(t.rig);
    expect(t.fire('bone.remove')).toBe(true);
  });

  it('declines Delete and Escape with no joint active, and everything with no rig', () => {
    const t = setup();
    expect(t.fire('bone.remove')).toBe(false);
    expect(t.fire('bone.deselect')).toBe(false);
    t.setTarget(null);
    expect(t.fire('bone.pick', { press: { x: 0, y: 0 } })).toBe(false);
    expect(t.drag([0, 0], [10, 10])).toEqual({});
  });
});
