import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear, polygonFromPoints, type Path } from '@weasel-js/geom';
import { useAnimator } from '@weasel-js/animator/react';
import type { Animator } from '@weasel-js/animator';
import { pathPoseDescriptor } from '../core/geometry/pathPoseDescriptor';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '../core/geometry/poseDescriptor';
import { createPoseOverrides } from '../core/scene/poseOverrides/poseOverrides';
import type { RectPose } from '../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { createReflowTransition, type ReflowScene, type ReflowTransitionOptions } from './reflow';

const A = 'a' as NodeId;

/** One node `a` at `pose`, a reflow over it on a manual clock, and the animator's tick listeners counted. */
function setup<TPose>(pose: TPose, opts: ReflowTransitionOptions<TPose>) {
  const cbs: ((t: number) => void)[] = [];
  let clock = 0;
  let listening = 0;
  let watching = 0;
  const { result } = renderHook(() => useAnimator({
    requestFrame: (cb) => { cbs.push(cb); return cbs.length; },
    cancelFrame: () => {},
    now: () => clock,
  }));
  const frame = (t: number) => {
    clock = t;
    act(() => { for (const cb of cbs.splice(0)) cb(t); });
  };
  const animator: Animator = {
    ...result.current,
    watch: (cb) => {
      const off = result.current.watch(cb);
      watching++;
      return () => { watching--; off(); };
    },
    onTick: (cb) => {
      const off = result.current.onTick(cb);
      listening++;
      return () => { listening--; off(); };
    },
  };
  const node = { id: A, pose };
  const scene: ReflowScene<TPose> = {
    overrides: createPoseOverrides<TPose>(() => undefined),
    get: (id) => (id === A ? node : undefined),
    childrenOf: () => [],
  };
  const options = { ms: 100, easing: linear, ...opts };
  const reflow = createReflowTransition(scene, animator, options);
  return { animator, frame, scene, node, reflow, options, listening: () => listening, watching: () => watching, shown: () => scene.overrides.read(A)?.pose };
}

const at = (x: number, y = 0): RectPose => ({ x, y, width: 10, height: 10 });

describe('a reflow between frames', () => {
  it('stops hearing the animator once its previews stand still, their last frame published', () => {
    const { frame, scene, reflow, listening, shown } = setup(at(0), {});
    const published: (number | undefined)[] = [];
    scene.overrides.subscribe(() => { published.push(shown()?.x); });
    act(() => { reflow.glide(A, at(100)); });
    expect(listening()).toBe(0);
    frame(0);
    frame(50);
    frame(100);
    expect(published.at(-1)).toBe(100);
    expect(listening()).toBe(0);
    expect(shown()?.x).toBe(100);

    act(() => { reflow.glide(A, at(200)); });
    expect(listening()).toBe(0);
    frame(100);
    frame(150);
    expect(published.at(-1)).toBeCloseTo(150);
  });
});

describe('a reflow between shapes with no path from one to the other', () => {
  const tri = (x: number): Path => polygonFromPoints([{ x, y: 0 }, { x: x + 10, y: 0 }, { x, y: 10 }]);
  const quad = (x: number): Path => polygonFromPoints([{ x, y: 0 }, { x: x + 10, y: 0 }, { x: x + 10, y: 10 }, { x, y: 10 }]);

  it('settles at once on the document pose, from rest and mid-glide', () => {
    const { frame, scene, node, reflow } = setup<Path>(quad(0), { geometry: pathPoseDescriptor });
    act(() => { reflow.settle(A, { from: tri(0) }); });
    expect(scene.overrides.has(A)).toBe(false);
    expect(reflow.poseOf(A)).toBeUndefined();

    act(() => { reflow.settle(A, { from: quad(50) }); });
    frame(0);
    frame(50);
    expect(scene.overrides.has(A)).toBe(true);
    node.pose = tri(0);
    act(() => { reflow.settle(A); });
    expect(scene.overrides.has(A)).toBe(false);
    frame(100);
    expect(scene.overrides.has(A)).toBe(false);
  });

  it('stands a preview at its slot at once, and glides on from there', () => {
    const { frame, reflow, shown } = setup<Path>(tri(0), { geometry: pathPoseDescriptor });
    act(() => { reflow.glide(A, tri(100)); });
    frame(0);
    frame(50);
    act(() => { reflow.glide(A, quad(20)); });
    expect(shown()).toEqual(quad(20));
    frame(60);
    expect(shown()).toEqual(quad(20));
    act(() => { reflow.glide(A, quad(40)); });
    frame(60);
    frame(110);
    expect(pathPoseDescriptor.getBounds(shown()!).x).toBeCloseTo(30);
  });

  it('holds nothing of a pose with neither axes nor lerp', () => {
    const none = { getBounds: () => at(0), remapBounds: (p) => p, fromBounds: (_b, p) => p } as PoseDescriptor<{ tag: string }>;
    const { scene, reflow } = setup({ tag: 'home' }, { geometry: none });
    expect(() => reflow.settle(A, { from: { tag: 'away' } })).toThrow('no axes');
    expect(scene.overrides.has(A)).toBe(false);
    expect(reflow.poseOf(A)).toBeUndefined();
  });
});

describe('a reflow whose geometry changes', () => {
  const along = (axis: 'x' | 'y'): PoseDescriptor<RectPose> => ({
    getBounds: (p) => p,
    remapBounds: (p) => p,
    fromBounds: (_b, p) => p,
    axes: (like) => ({ count: 1, to: (p) => [p[axis]], from: (a) => ({ ...like, [axis]: a[0]! }) }),
  });

  it('glides the next slot by the new one, from the pose on screen', () => {
    const { frame, reflow, options, shown } = setup(at(0), { geometry: along('x') });
    act(() => { reflow.glide(A, at(100)); });
    frame(0);
    frame(50);
    expect(shown()?.x).toBeCloseTo(50);
    options.geometry = along('y');
    act(() => { reflow.glide(A, at(50, 100)); });
    expect(shown()?.y).toBeCloseTo(0);
    frame(100);
    expect(shown()?.y).toBeCloseTo(50);
    frame(150);
    expect(shown()).toMatchObject({ x: 50, y: 100 });
  });
});

it('restarts an unchanged destination when the descriptor changes', () => {
  const { reflow, frame, options, shown } = setup(at(0), {});
  reflow.glide(A, at(100));
  frame(0);
  frame(50);
  options.geometry = { ...RECT_POSE_DESCRIPTOR, lerp: (from) => from };
  reflow.glide(A, at(100));
  frame(75);
  expect(shown()?.x).toBeCloseTo(50);
});

it('reinstalls a cleared preview for the same destination', () => {
  const { scene, reflow, shown } = setup(at(0), {});
  reflow.glide(A, at(100));
  scene.overrides.clear(A);
  reflow.glide(A, at(100));
  expect(shown()).toEqual(at(0));
});

describe.each([false, true])('canceling a preview (no axes: %s)', (noAxes) => {
  it.each(['cancelAll', 'cancelKey'] as const)('publishes the resting pose and releases its feed after %s', (cancel) => {
    const tagged = (x: number) => ({ ...at(x), tag: 'point' });
    const pose = noAxes ? tagged : at;
    const geometry = noAxes ? {
      ...RECT_POSE_DESCRIPTOR, axes: () => null,
      lerp: (from: RectPose, to: RectPose, t: number) => pose(from.x + (to.x - from.x) * t),
    } : RECT_POSE_DESCRIPTOR;
    const { reflow, animator, frame, shown, listening, watching } = setup(pose(0), { geometry });
    reflow.glide(A, pose(100));
    frame(0);
    frame(50);
    expect(shown()?.x).toBeCloseTo(50);
    expect(listening()).toBe(noAxes ? 1 : 0);
    expect(watching()).toBe(noAxes ? 1 : 0);
    if (cancel === 'cancelAll') animator.cancelAll();
    else animator.cancelKey(`reflow:${A}`);
    expect(listening()).toBe(0);
    expect(watching()).toBe(0);
    if (cancel === 'cancelKey' && !noAxes) frame(50);
    expect(shown()).toBe(reflow.poseOf(A));
    expect(shown()?.x).toBeCloseTo(50);
  });
});
