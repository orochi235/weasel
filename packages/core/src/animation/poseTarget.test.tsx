import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { IDENTITY_POSE_COMPOSITION } from '../core/scene/posing/composeFrame';
import { createScene } from '../core/scene/scene';
import { effectivePose } from '../core/scene/posing/effectivePose';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '../core/geometry/poseDescriptor';
import type { RectPose } from '../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { useAnimator } from '@weasel-js/animator/react';
import { createPoseTarget, poseAxes, scenePoseTarget } from './poseTarget';
import type { Animator } from '@weasel-js/animator';

type Pose = RectPose & { rotation?: number };

function setup(pose: Pose = { x: 0, y: 0, width: 10, height: 10 }) {
  const cbs: ((t: number) => void)[] = [];
  let clock = 0;
  const { result } = renderHook(() => useAnimator({
    requestFrame: (cb) => { cbs.push(cb); return cbs.length; },
    cancelFrame: () => {},
    now: () => clock,
  }));
  const frame = (t: number) => {
    clock = t;
    act(() => { for (const cb of cbs.splice(0)) cb(t); });
  };
  const scene = createScene<object, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose, data: {} });
  const shown = (id: NodeId = a) => effectivePose(scene, scene.get(id)!);
  return { animator: (): Animator => result.current, frame, scene, a, shown };
}

const at = (x: number, y = 0): Pose => ({ x, y, width: 10, height: 10 });

it('replaces a scene target when the numeric fields change without changing the axis count', () => {
  type Flat = { x: number; y: number } | { u: number; v: number };
  const scene = createScene<object, 'main', Flat>({
    composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }],
  });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 1, y: 2 }, data: {} });
  const descriptor: PoseDescriptor<Flat> = {
    getBounds: () => ({ x: 0, y: 0, width: 0, height: 0 }),
    remapBounds: (value) => value,
    fromBounds: (_bounds, value) => value,
  };
  const first = scenePoseTarget(scene, id, descriptor)!;
  scene.setPose(id, { u: 3, v: 4 });
  const next = scenePoseTarget(scene, id, descriptor)!;
  expect(next).not.toBe(first);
  expect(next.axes.names).toEqual(['u', 'v']);
  expect(next.axes.to(next.committed())).toEqual([3, 4]);
});

describe('createPoseTarget', () => {
  it('commits the destination to its owner and shows the travel through the overrides', () => {
    const { animator, frame, scene, a, shown } = setup();
    let committed: Pose = at(0);
    const target = createPoseTarget<Pose>({
      id: a, get: () => committed, set: (p) => { committed = p; }, overrides: scene.overrides,
    });
    act(() => { animator().tween({ target, to: at(100), ms: 100, easing: linear }); });
    expect(committed.x).toBe(100);
    // Shown from the start, so no frame paints the destination early.
    expect(scene.overrides.read(a)?.pose?.x).toBeCloseTo(0);
    frame(0);
    frame(50);
    expect(shown().x).toBeCloseTo(50);
    frame(100);
    expect(scene.overrides.has(a)).toBe(false);
  });

  it('shows the travel again on the next frame after the table drops the node\'s overrides', () => {
    const { animator, frame, scene, a, shown } = setup();
    const target = scenePoseTarget(scene, a)!;
    act(() => { animator().tween({ target, to: at(100), ms: 100, easing: linear }); });
    frame(0);
    frame(20);
    scene.overrides.clear(a);
    frame(50);
    expect(shown().x).toBeCloseTo(50);
  });

  it('leaves alone an override laid over its own while it moves', () => {
    const { animator, frame, scene, a } = setup();
    const target = scenePoseTarget(scene, a)!;
    act(() => { animator().tween({ target, to: at(100), ms: 100, easing: linear }); });
    frame(0);
    const drag = { pose: at(7) };
    scene.overrides.set(a, drag);
    frame(50);
    expect(scene.overrides.get(a)).toBe(drag);
    frame(100);
    expect(scene.overrides.get(a)).toBe(drag);
  });

  it('shows the commit of a drag laid over it, not its own last frame, as soon as the drag lets go', () => {
    const { animator, frame, scene, a, shown } = setup();
    const target = scenePoseTarget(scene, a)!;
    act(() => { animator().tween({ target, to: at(100), ms: 100, easing: linear }); });
    frame(0);
    const drag = scene.overrides.hold();
    drag.set([[a, at(7)]]);
    frame(50);
    scene.setPose(a, at(7));
    drag.drop();
    expect(target.active).toBe(false);
    expect(scene.overrides.has(a)).toBe(false);
    expect(shown().x).toBe(7);
    frame(66);
    expect(shown().x).toBe(7);
  });

  it('refuses a pose it cannot map to numbers', () => {
    const { scene, a } = setup();
    expect(() => createPoseTarget<unknown>({
      id: a, get: () => ({ points: [{ x: 0, y: 0 }] }), set: () => {}, overrides: scene.overrides as never,
    })).toThrow('axes');
  });
});

describe('scenePoseTarget', () => {
  it('hands back one target per node', () => {
    const { scene, a } = setup();
    expect(scenePoseTarget(scene, a)).toBe(scenePoseTarget(scene, a));
  });

  it('hands back the target a node already has, whatever descriptor a later call names', () => {
    const { scene, a } = setup();
    const corner: PoseDescriptor<Pose> = {
      ...RECT_POSE_DESCRIPTOR,
      axes: () => ({ count: 2, to: (p) => [p.x, p.y], from: (v) => ({ x: v[0]!, y: v[1]!, width: 10, height: 10 }) }),
    };
    const made = scenePoseTarget(scene, a, corner);
    expect(made?.axisCount).toBe(2);
    expect(scenePoseTarget(scene, a)).toBe(made);
    expect(scenePoseTarget(scene, a, RECT_POSE_DESCRIPTOR)).toBe(made);
  });

  it('commits to the document without recording, and the node rests there', () => {
    const { animator, frame, scene, a, shown } = setup();
    const entries = scene.historyEntries().length;
    act(() => { animator().tween({ target: scenePoseTarget(scene, a)!, to: at(100), ms: 100, easing: linear }); });
    expect(scene.get(a)!.pose.x).toBe(100);
    expect(shown().x).toBeCloseTo(0);
    frame(0);
    frame(100);
    expect(shown().x).toBe(100);
    expect(scene.historyEntries().length).toBe(entries);
  });

  it('has none for a node deleted after its animation came to rest', () => {
    const { animator, frame, scene, a } = setup();
    act(() => { animator().tween({ target: scenePoseTarget(scene, a)!, to: at(100), ms: 100, easing: linear }); });
    frame(0);
    frame(100);
    scene.remove(a);
    expect(scenePoseTarget(scene, a)).toBeUndefined();
  });

  it('has none for a node that is not there, or whose pose has no axes', () => {
    const { scene } = setup();
    expect(scenePoseTarget(scene, 'nope')).toBeUndefined();
    const paths = createScene<object, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const p = paths.add({ kind: 'mark', layer: 'main', pose: { kind: 'polygon', points: [] }, data: {} });
    expect(scenePoseTarget(paths, p)).toBeUndefined();
  });

  it('keeps the fields of the pose it does not move as they are in the document', () => {
    const { animator, frame, scene, a, shown } = setup();
    const target = scenePoseTarget(scene, a)!;
    act(() => { animator().tween({ target, to: at(100), ms: 100, easing: linear }); });
    frame(0);
    scene.setPose(a, { ...at(100), tag: 'later' } as Pose);
    frame(50);
    expect((shown() as Pose & { tag?: string }).tag).toBe('later');
  });
});

describe('poseAxes', () => {
  it('reads a rect pose through its descriptor, with rotation as an angle', () => {
    const axes = poseAxes<Pose>(RECT_POSE_DESCRIPTOR, at(0))!;
    expect(axes.count).toBe(9);
    expect(axes.angles).toEqual([4]);
    expect(axes.to({ ...at(3, 4), rotation: 1 })).toEqual([3, 4, 10, 10, 1, 1, 0, 0, 1]);
    expect(axes.from([1, 2, 3, 4, 0, 1, 0, 0, 1])).toEqual({ x: 1, y: 2, width: 3, height: 4 });
    expect(axes.from([1, 2, 3, 4, 0.5, 1, 0, 0, 1])).toMatchObject({ rotation: 0.5 });
  });

  it('falls back to the flat fields of a pose the descriptor does not map', () => {
    const axes = poseAxes<unknown>(RECT_POSE_DESCRIPTOR as never, { cx: 1, cy: 2, r: 3 })!;
    expect(axes.to({ cx: 1, cy: 2, r: 3 })).toEqual([1, 2, 3]);
  });

  it('turns a rect the short way round', () => {
    const { animator, frame, scene, a, shown } = setup({ ...at(0), rotation: 0.1 });
    const target = scenePoseTarget(scene, a)!;
    act(() => {
      animator().tween({ target, to: { ...at(0), rotation: Math.PI * 2 - 0.1 }, ms: 100, easing: linear });
    });
    frame(0);
    frame(50);
    // Through zero, not back through half a turn.
    expect(Math.cos(shown().rotation!)).toBeCloseTo(1, 6);
  });
});

describe('scenePoseTarget as its node changes under it', () => {
  const moving = () => {
    const s = setup();
    const target = scenePoseTarget(s.scene, s.a)!;
    act(() => { s.animator().tween({ target, to: at(100), ms: 100, easing: linear }); });
    s.frame(0);
    s.frame(40);
    return { ...s, target };
  };

  it('answers undefined for a node removed mid-flight', () => {
    const { scene, a } = moving();
    act(() => { scene.remove(a); });
    expect(scenePoseTarget(scene, a)).toBeUndefined();
  });

  it('shows nothing for a node removed mid-flight, and still finishes the flight', () => {
    const { animator, frame, scene, a } = setup();
    let done = false;
    act(() => { animator().tween({ target: scenePoseTarget(scene, a)!, to: at(100), ms: 100, easing: linear, onDone: () => { done = true; } }); });
    frame(0);
    frame(40);
    act(() => { scene.remove(a); });
    frame(60);
    expect(scene.overrides.has(a)).toBe(false);
    frame(100);
    expect(done).toBe(true);
    expect(scene.overrides.has(a)).toBe(false);
  });

  it('lets go of a node loadState replaced, though the new one holds the same pose', () => {
    const { frame, scene, a, shown, target } = moving();
    act(() => { scene.loadState(scene.toJSON()); });
    frame(50);
    expect(shown()).toEqual(at(100));
    expect(scene.overrides.has(a)).toBe(false);
    expect(target.active).toBe(false);
    expect(scenePoseTarget(scene, a)).not.toBe(target);
  });

  it('writes nothing to the node that replaced its own as what moves it is canceled', () => {
    const { animator, scene, a } = moving();
    act(() => { scene.loadState(scene.toJSON()); });
    act(() => { animator().cancelAll(); });
    expect(scene.get(a)!.pose).toEqual(at(100));
  });

  it('does not resume on a node an undo brought back', () => {
    const { frame, scene, a, shown } = moving();
    act(() => { scene.remove(a); });
    act(() => { scene.undo(); });
    frame(50);
    expect(shown()).toEqual(at(100));
    expect(scene.overrides.has(a)).toBe(false);
  });

  it('makes a target for a new shape while the old one is still moving', () => {
    type Line = { pts: number[] };
    const line: PoseDescriptor<Line> = {
      getBounds: () => ({ x: 0, y: 0, width: 1, height: 1 }),
      remapBounds: (p) => p,
      fromBounds: (_b, p) => p,
      axes: (like) => ({ count: like.pts.length, to: (p) => [...p.pts], from: (v) => ({ pts: Array.from(v) }) }),
    };
    const { animator, frame } = setup();
    const scene = createScene<object, 'main', Line>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { pts: [0, 0] }, data: {} });
    const shown = () => effectivePose(scene, scene.get(id)!).pts;
    const old = scenePoseTarget(scene, id, line)!;
    act(() => { animator().tween({ target: old, to: { pts: [10, 10] }, ms: 100, easing: linear }); });
    frame(0);
    frame(50);
    scene.setPose(id, { pts: [10, 10, 10] });
    const next = scenePoseTarget(scene, id, line)!;
    expect(next.axisCount).toBe(3);
    expect(shown()).toEqual([10, 10, 10]);
    act(() => { animator().tween({ target: next, to: { pts: [20, 20, 20] }, ms: 100, easing: linear }); });
    frame(50);
    frame(100);
    expect(shown()).toEqual([15, 15, 15].map((n) => expect.closeTo(n)));
    expect(old.active).toBe(false);
    expect(scenePoseTarget(scene, id, line)).toBe(next);
  });
});
