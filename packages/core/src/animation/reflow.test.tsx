import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { stubReducedMotion } from '@weasel-js/react/testing/stubMatchMedia';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '../core/geometry/poseDescriptor';
import { createScene } from '../core/scene/scene';
import { effectivePose } from '../core/scene/posing/effectivePose';
import type { RectPose } from '../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { useAnimator } from '@weasel-js/animator/react';
import { createPoseOverrides } from '../core/scene/poseOverrides/poseOverrides';
import { createReflowTransition, useAnimatedReflow, type ReflowScene, type ReflowTransitionOptions } from './reflow';
import type { Animator, AnimatorEvent } from '@weasel-js/animator';

/** Manual frame pump over the animator's injected clock. */
function setup() {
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
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
  const where = (id: NodeId) => effectivePose(scene, scene.get(id)!);
  return { animator: (): Animator => result.current, frame, scene, a, where };
}

const TWEEN: ReflowTransitionOptions<RectPose> = { ms: 100, easing: linear };
const at = (x: number, y = 0): RectPose => ({ x, y, width: 10, height: 10 });

/** A scene of one node `id` at `pose`, holding nothing but what a reflow reads. */
function sceneOf(id: string, pose: RectPose): ReflowScene<RectPose> {
  return {
    overrides: createPoseOverrides<RectPose>(() => undefined),
    get: (n) => (n === id ? { id: n, pose } : undefined),
    childrenOf: () => [],
  };
}

describe('createReflowTransition', () => {
  it('lands at every axis of a longer array preview', () => {
    const { animator, a, frame } = setup();
    const overrides = createPoseOverrides<number[]>(() => undefined);
    const scene: ReflowScene<number[]> = {
      overrides, get: () => ({ id: a, pose: [0, 0] }), childrenOf: () => [],
    };
    const geometry: PoseDescriptor<number[]> = {
      getBounds: () => ({ x: 0, y: 0, width: 0, height: 0 }),
      remapBounds: (pose) => pose,
      fromBounds: (_bounds, pose) => pose,
    };
    const transition = createReflowTransition(scene, animator(), { ms: 100, geometry });
    act(() => { transition.glide(a, [0, 0]); });
    act(() => { transition.glide(a, [10, 20, 30]); });
    expect(transition.poseOf(a)).toEqual([10, 20, 30]);
    frame(0);
    frame(100);
    expect(transition.poseOf(a)).toEqual([10, 20, 30]);
  });

  it('leaves another reflow\'s glide of the same id running when it is disposed or stopped', () => {
    const { animator, frame, a } = setup();
    const one = sceneOf(a, at(0));
    const two = sceneOf(a, at(0));
    const first = createReflowTransition(one, animator(), TWEEN);
    const second = createReflowTransition(two, animator(), TWEEN);
    act(() => { first.glide(a, at(100)); second.glide(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { first.dispose(); });
    expect(one.overrides.has(a)).toBe(false);
    frame(100);
    expect(second.poseOf(a)?.x).toBe(100);
    act(() => { second.settle(a); });
    frame(150);
    frame(250);
    expect(two.overrides.has(a)).toBe(false);
  });

  it.each([
    ['a pose with axes', {}],
    ['a lerped pose', { geometry: { ...RECT_POSE_DESCRIPTOR, lerp: (a: RectPose, b: RectPose, t: number) => ({ ...a, x: a.x + (b.x - a.x) * t }) } }],
  ])('leaves another reflow\'s glide of the same id running when a spring retargets, on %s', (_, geometry) => {
    const { animator, frame, a } = setup();
    const one = sceneOf(a, at(0));
    const two = sceneOf(a, at(0));
    const first = createReflowTransition(one, animator(), { ...geometry, spring: { preset: 'stiff' } });
    const second = createReflowTransition(two, animator(), { ...geometry, ...TWEEN });
    act(() => { first.glide(a, at(100)); second.glide(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { first.glide(a, at(200)); });
    frame(100);
    expect(second.poseOf(a)?.x).toBe(100);
    expect(animator().isActive(`reflow:${a}`)).toBe(true);
  });

  it('glides from where the node is shown to the target, then holds it there', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    expect(where(a).x).toBe(0);
    frame(0);
    frame(50);
    expect(where(a).x).toBeCloseTo(50);
    frame(100);
    expect(where(a).x).toBe(100);
    frame(200);
    // Held by the override; the document never moved.
    expect(where(a).x).toBe(100);
    expect(scene.get(a)!.pose.x).toBe(0);
    expect(reflow.poseOf(a)?.x).toBe(100);
  });

  it('retargets mid-glide from the pose on screen, with no jump', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    const shown = where(a).x;
    act(() => { reflow.glide(a, at(0, 80)); });
    expect(where(a).x).toBeCloseTo(shown);
    frame(50);
    expect(where(a).x).toBeCloseTo(shown);
    frame(100);
    // The first leg is done; the second has half of its own (100, -80) left.
    expect(where(a).x).toBeCloseTo(50);
    expect(where(a).y).toBeCloseTo(40);
    frame(150);
    expect(where(a)).toMatchObject({ x: 0, y: 80 });
  });

  it('adds a timed retarget to the glide still running, under one key', () => {
    const { animator, frame, scene, a, where } = setup();
    const events: AnimatorEvent[] = [];
    animator().watch((e) => events.push(e));
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { reflow.glide(a, at(200)); });
    expect(animator().live().filter((r) => r.key === `reflow:${a}`)).toHaveLength(2);
    expect(events.map((e) => e.type)).toEqual(['start', 'start']);
    frame(75);
    // 25 left of the first leg and 75 of the second.
    expect(where(a).x).toBeCloseTo(200 - 25 - 75);
    expect(reflow.poseOf(a)?.x).toBeCloseTo(100);
  });

  it('carries its velocity into a spring retarget', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), { spring: { stiffness: 1, damping: 1, mass: 1 } });
    act(() => { reflow.glide(a, at(1000)); });
    frame(0);
    for (let t = 16; t <= 480; t += 16) frame(t);
    const before = where(a).x;
    frame(496);
    const step = where(a).x - before;
    expect(step).toBeGreaterThan(0.5);
    // Sent straight down from where it is: a spring starting from rest would not move in x.
    act(() => { reflow.glide(a, at(where(a).x, 50)); });
    expect(animator().live().filter((r) => r.key === `reflow:${a}`)).toHaveLength(1);
    const held = where(a).x;
    frame(512);
    expect(where(a).x - held).toBeGreaterThan(step * 0.8);
  });

  it('keeps its progress when handed the target it is already heading for', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { reflow.glide(a, at(100)); });
    frame(100);
    expect(where(a).x).toBe(100);
  });

  it('restarts a glide the animator canceled when asked for the same target again', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { animator().cancelAll(); });
    act(() => { reflow.glide(a, at(100)); });
    frame(50);
    frame(150);
    expect(where(a).x).toBe(100);

    act(() => { reflow.settle(a); });
    frame(150);
    frame(200);
    act(() => { animator().cancelKey(`reflow:${a}`); });
    act(() => { reflow.settle(a); });
    frame(200);
    frame(300);
    expect(scene.overrides.get(a)).toBeUndefined();
    expect(where(a).x).toBe(0);
  });

  it('claims one cancelKey per node, so a new spring target steals the running glide', () => {
    const { animator, frame, scene, a } = setup();
    const events: AnimatorEvent[] = [];
    animator().watch((e) => events.push(e));
    const reflow = createReflowTransition(scene, animator(), { spring: { preset: 'stiff' } });
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    act(() => { reflow.glide(a, at(200)); });
    const rows = animator().live().filter((r) => r.key === `reflow:${a}`);
    expect(rows).toHaveLength(1);
    expect(events.map((e) => e.type)).toEqual(['start', 'interrupt', 'start']);
    expect(events.every((e) => e.animation.label === 'reflow')).toBe(true);
  });

  it('lets another animator call under the same key steal the glide', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { animator().cancelKey(`reflow:${a}`); });
    frame(100);
    // Stopped where it was, still overridden.
    expect(where(a).x).toBeCloseTo(50);
  });

  it('settles back onto the document pose and then lets go of the node', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(100);
    act(() => { reflow.settle(a); });
    frame(150);
    expect(where(a).x).toBeCloseTo(50);
    expect(scene.overrides.has(a)).toBe(true);
    frame(200);
    expect(where(a).x).toBe(0);
    expect(scene.overrides.has(a)).toBe(false);
    expect(reflow.poseOf(a)).toBeUndefined();
  });

  it('settles onto a document pose that moved while it glided', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    scene.setPose(a, at(100));
    act(() => { reflow.settle(a); });
    frame(75);
    // Already heading there: the glide it is on finishes the job.
    expect(where(a).x).toBeCloseTo(75);
    frame(100);
    expect(scene.overrides.has(a)).toBe(false);
    expect(where(a).x).toBe(100);
  });

  it('stop drops the override at once and cancels the glide', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { reflow.stop(a); });
    expect(scene.overrides.has(a)).toBe(false);
    expect(animator().isActive(`reflow:${a}`)).toBe(false);
    frame(100);
    expect(where(a).x).toBe(0);
  });

  it('leaves alone an override something else installed over its own', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { reflow.settle(a); });
    const theirs = { pose: at(300) };
    scene.overrides.set(a, theirs);
    frame(200);
    expect(scene.overrides.get(a)).toBe(theirs);
    expect(where(a).x).toBe(300);
  });

  it('glides from a given pose rather than the one on screen', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100), { from: at(200) }); });
    expect(where(a).x).toBe(200);
    frame(0);
    frame(50);
    expect(where(a).x).toBeCloseTo(150);
    frame(100);
    expect(where(a).x).toBe(100);
  });

  it('restarts a running glide from a given pose, even toward the same target', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { reflow.glide(a, at(100), { from: at(300) }); });
    expect(where(a).x).toBe(300);
    frame(100);
    expect(where(a).x).toBeCloseTo(200);
  });

  it('holds a node in place when the given pose is its target', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    const shown = reflow.poseOf(a)!;
    act(() => { reflow.glide(a, shown, { from: shown }); });
    expect(animator().isActive(`reflow:${a}`)).toBe(false);
    frame(100);
    expect(where(a).x).toBeCloseTo(50);
    expect(scene.overrides.has(a)).toBe(true);
  });

  it('settles a node it was not moving from a given pose onto its document pose', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.settle(a, { from: at(80) }); });
    expect(where(a).x).toBe(80);
    frame(0);
    frame(50);
    expect(where(a).x).toBeCloseTo(40);
    frame(100);
    expect(where(a).x).toBe(0);
    expect(scene.overrides.has(a)).toBe(false);
  });

  it('settling from a given pose glides under an override laid over its own, which shows until it lets go', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    const over = { pose: at(300) };
    scene.overrides.set(a, over);
    act(() => { reflow.settle(a, { from: at(300) }); });
    frame(100);
    expect(where(a).x).toBe(300);
    scene.overrides.clear(a, over);
    expect(where(a).x).toBeCloseTo(150);
    frame(150);
    expect(where(a).x).toBe(0);
    expect(scene.overrides.has(a)).toBe(false);
  });

  it('leaves a resize\'s preview over its glide when it retargets or settles mid-resize', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    const resize = scene.overrides.hold();
    resize.set([[a, { x: 40, y: 0, width: 30, height: 30 }]]);
    act(() => { reflow.glide(a, at(200)); });
    expect(where(a)).toEqual({ x: 40, y: 0, width: 30, height: 30 });
    act(() => { reflow.settle(a); });
    frame(75);
    expect(where(a)).toEqual({ x: 40, y: 0, width: 30, height: 30 });
    resize.drop();
    expect(scene.overrides.has(a)).toBe(true);
    expect(where(a)).not.toEqual({ x: 40, y: 0, width: 30, height: 30 });
  });

  it('settling from the document pose itself leaves nothing behind', () => {
    const { animator, scene, a } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.settle(a, { from: at(0) }); });
    expect(scene.overrides.has(a)).toBe(false);
    expect(reflow.poseOf(a)).toBeUndefined();
    expect(animator().isActive(`reflow:${a}`)).toBe(false);
  });

  it('springs to the target when given a spring', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), { spring: { preset: 'stiff' } });
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(16);
    expect(where(a).x).toBeGreaterThan(0);
    for (let t = 32; t < 3000; t += 16) frame(t);
    expect(where(a).x).toBeCloseTo(100, 1);
    expect(animator().isActive(`reflow:${a}`)).toBe(false);
  });
});

describe('useAnimatedReflow', () => {
  it('is null until given options, and drops its overrides when turned off', () => {
    const { animator, frame, scene, a } = setup();
    const { result, rerender } = renderHook(
      ({ opts }: { opts: ReflowTransitionOptions<RectPose> | null }) => useAnimatedReflow(scene, animator(), opts),
      { initialProps: { opts: null as ReflowTransitionOptions<RectPose> | null } },
    );
    expect(result.current).toBeNull();
    rerender({ opts: TWEEN });
    act(() => { result.current!.glide(a, at(100)); });
    frame(0);
    frame(50);
    expect(scene.overrides.has(a)).toBe(true);
    rerender({ opts: null });
    expect(result.current).toBeNull();
    expect(scene.overrides.has(a)).toBe(false);
  });

  it('reads a changed duration without rebuilding', () => {
    const { animator, frame, scene, a, where } = setup();
    const { result, rerender } = renderHook(
      ({ opts }: { opts: ReflowTransitionOptions<RectPose> }) => useAnimatedReflow(scene, animator(), opts),
      { initialProps: { opts: TWEEN } },
    );
    const first = result.current;
    rerender({ opts: { ms: 200, easing: linear } });
    expect(result.current).toBe(first);
    act(() => { result.current!.glide(a, at(100)); });
    frame(0);
    frame(100);
    expect(where(a).x).toBeCloseTo(50);
  });
});

describe('reflow under prefers-reduced-motion', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('moves a node to its slot at once in place of the default duration', () => {
    stubReducedMotion(true);
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), { easing: linear });
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(16);
    expect(where(a).x).toBe(100);
  });

  it('leaves a duration the options name', () => {
    stubReducedMotion(true);
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    expect(where(a).x).toBeCloseTo(50);
  });
});

describe('createReflowTransition once another node has the id', () => {
  it('forgets the glide of the one before it', () => {
    const { animator, frame, scene, a, where } = setup();
    const reflow = createReflowTransition(scene, animator(), TWEEN);
    act(() => { reflow.glide(a, at(100)); });
    frame(0);
    frame(50);
    act(() => { scene.loadState(scene.toJSON()); });
    expect(reflow.poseOf(a)).toBeUndefined();
    act(() => { reflow.settle(a); });
    expect(scene.overrides.has(a)).toBe(false);
    act(() => { reflow.glide(a, at(200)); });
    frame(50);
    frame(100);
    // From where the loaded node is, not from where the glide before had brought the old one.
    expect(where(a).x).toBeCloseTo(100);
  });
});

it('releases a deleted preview when its glide ends', () => {
  const { animator, scene, a, frame } = setup();
  const transition = createReflowTransition(scene, animator(), TWEEN);
  transition.glide(a, at(100));
  scene.remove(a);
  frame(0);
  frame(100);
  expect(transition.poseOf(a)).toBeUndefined();
});

const tagged = (x: number) => ({ ...at(x), tag: 'point' });

const axislessRect: PoseDescriptor<RectPose> = {
  ...RECT_POSE_DESCRIPTOR,
  axes: () => null,
  lerp: (from, to, t) => tagged(from.x + (to.x - from.x) * t),
};

describe.each([
  { name: 'target tween', timing: TWEEN },
  { name: 'target spring', timing: { spring: {} } },
  { name: 'axisless tween', timing: { ...TWEEN, geometry: axislessRect } },
  { name: 'axisless spring', timing: { spring: {}, geometry: axislessRect } },
])('$name lifecycle', ({ timing }: { timing: ReflowTransitionOptions<RectPose> }) => {
  const pose = timing.geometry ? tagged : at;

  it.each(['stop', 'dispose', 'replace'] as const)('honors %s during a glide start', (action) => {
    const { animator, scene, a } = setup();
    if (timing.geometry) scene.setPose(a, pose(0));
    const transition = createReflowTransition(scene, animator(), timing);
    const off = animator().watch(({ type }) => {
      if (type !== 'start') return;
      off();
      if (action === 'stop') transition.stop(a);
      if (action === 'dispose') transition.dispose();
      if (action === 'replace') transition.settle(a, { from: pose(200) });
    });
    transition.settle(a, { from: pose(100) });
    expect(transition.poseOf(a)?.x).toBe(action === 'replace' ? 200 : undefined);
    expect(animator().live()).toHaveLength(action === 'replace' ? 1 : 0);
  });

  it('keeps a replacement started by a settling glide’s end listener', () => {
    const { animator, scene, a, frame } = setup();
    if (timing.geometry) scene.setPose(a, pose(0));
    const transition = createReflowTransition(scene, animator(), timing);
    const off = animator().watch(({ type }) => {
      if (type !== 'end') return;
      off();
      transition.stop(a);
      transition.settle(a, { from: pose(200) });
    });
    transition.settle(a, { from: pose(100) });
    frame(0);
    frame(3000);
    expect(transition.settling?.(a)).toBe(true);
  });
});
