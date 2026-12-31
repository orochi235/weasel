import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { useAnimator } from '@weasel-js/animator/react';
import { createPoseOverrides } from '../core/scene/poseOverrides/poseOverrides';
import type { PoseRemoval } from '../core/scene/poseWrites/poseWrites';
import type { RectPose } from '../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { RECT_POSE_DESCRIPTOR as RECT, type PoseDescriptor } from '../core/geometry/poseDescriptor';
import { createDepartures, fadedDescriptor } from './departures';
import { liveAxes } from './poseTarget';
import { createReflowTransition, type ReflowScene, type ReflowTransitionOptions } from './reflow';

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
  const scene: ReflowScene<RectPose> = {
    overrides: createPoseOverrides<RectPose>(() => undefined),
    get: () => undefined,
    childrenOf: () => [],
  };
  const transition = (opts: ReflowTransitionOptions<RectPose> = {}) =>
    createReflowTransition(scene, result.current, { ms: 100, easing: linear, ...opts });
  return { frame, scene, transition, animator: () => result.current };
}

const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const removal = (id: string, pose: RectPose) =>
  ({ id: id as NodeId, pose, parent: null, children: [], origin: 'call' }) as unknown as PoseRemoval<RectPose, unknown>;
const exit = (p: RectPose): RectPose => ({ ...p, y: p.y + 50 });

describe('createDepartures', () => {
  it('lets a ghost finish its fade when a later departure comes through another transition', () => {
    const { frame, transition } = setup();
    const departures = createDepartures<RectPose, unknown>();
    act(() => { departures.leave(removal('a', at(0)), exit, transition()); });
    frame(0);
    frame(50);
    act(() => { departures.leave(removal('b', at(20)), exit, transition()); });
    const a = departures.shown().find((d) => d.removal.id === 'a');
    expect(a?.alpha).toBeCloseTo(0.5);
    frame(80);
    expect(departures.shown().find((d) => d.removal.id === 'a')?.alpha).toBeCloseTo(0.2);
    frame(200);
    frame(300);
    expect(departures.shown()).toEqual([]);
  });

  const lerped: PoseDescriptor<RectPose> = {
    ...(RECT as PoseDescriptor<RectPose>),
    axes: () => null,
    lerp: (a, b, t) => ({ ...a, tag: 'lerped', y: a.y + (b.y - a.y) * t }) as RectPose,
  };
  // A field that is no number leaves a pose with no axes but a descriptor's.
  const tagged = { ...at(0), tag: 'lerped' } as RectPose;

  it.each([
    ['axes', at(0), {}],
    ['a lerp alone', tagged, { geometry: lerped }],
  ])('drops the ghost whose fade is canceled through the animator, on a pose with %s', (_, pose, opts) => {
    for (const cancel of ['cancelAll', 'cancelKey'] as const) {
      const { frame, transition, animator } = setup();
      const departures = createDepartures<RectPose, unknown>();
      act(() => { departures.leave(removal('a', pose), exit, transition(opts)); });
      frame(0);
      frame(50);
      expect(departures.shown()[0]?.alpha).toBeCloseTo(0.5);
      act(() => { if (cancel === 'cancelAll') animator().cancelAll(); else animator().cancelKey('reflow:a'); });
      expect(departures.shown()).toEqual([]);
    }
  });

  it.each([
    ['a timed fade', {}],
    ['a spring', { spring: { preset: 'stiff' as const } }],
    ['a spring on a lerp alone', { spring: { preset: 'stiff' as const }, geometry: lerped }],
  ])('keeps the ghost through a retarget of %s', (_, opts) => {
    const { frame, scene, transition } = setup();
    const home = { pose: { ...tagged } };
    const over = transition(opts).over<RectPose>({ ...scene, get: (id) => ({ id, ...home }) }, (mine) => mine);
    act(() => { over.settle('a', { from: { ...tagged, y: 100 } }); });
    frame(0);
    frame(16);
    home.pose = { ...tagged, y: 50 };
    act(() => { over.settle('a'); });
    expect(over.poseOf('a')).toBeDefined();
    for (let t = 32; t < 4000; t += 16) frame(t);
    expect(over.poseOf('a')).toBeUndefined();
  });
});

describe('the axes a wrapped pose descriptor answers', () => {
  type Turned = { x: number; q: [number, number, number, number] };
  const turned: PoseDescriptor<Turned> = {
    getBounds: () => ({ x: 0, y: 0, width: 1, height: 1 }),
    remapBounds: (p) => p,
    fromBounds: (_b, p) => p,
    axes: () => ({
      count: 5, rotations: [1], names: ['x', 'q.x', 'q.y', 'q.z', 'q.w'],
      to: (p) => [p.x, ...p.q],
      from: (a) => ({ x: a[0]!, q: [a[1]!, a[2]!, a[3]!, a[4]!] }),
      add: (p, d) => ({ x: p.x + d[0]!, q: p.q }),
    }),
  };
  const pose: Turned = { x: 0, q: [0, 0, 0, 1] };

  it('keep its rotations and names, a ghost\'s with its opacity after them', () => {
    const live = liveAxes(turned, () => pose)!;
    expect(live.rotations).toEqual([1]);
    expect(live.names).toEqual(['x', 'q.x', 'q.y', 'q.z', 'q.w']);
    const faded = fadedDescriptor(turned).axes!({ pose, alpha: 1 })!;
    expect(faded.rotations).toEqual([1]);
    expect(faded.names).toEqual(['x', 'q.x', 'q.y', 'q.z', 'q.w', 'alpha']);
    expect(faded.count).toBe(6);
  });
});
