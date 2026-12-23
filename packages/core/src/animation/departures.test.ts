import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { useAnimator } from '@weasel-js/animator/react';
import { createPoseOverrides } from '../core/scene/poseOverrides';
import type { PoseRemoval } from '../core/scene/poseWrites';
import type { NodeId, RectPose } from '../core/scene/types';
import type { PoseDescriptor } from '../core/geometry/poseDescriptor';
import { createDepartures, fadedDescriptor } from './departures';
import { liveAxes } from './poseTarget';
import { createReflowTransition, type ReflowScene } from './reflow';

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
  const transition = () => createReflowTransition(scene, result.current, { ms: 100, easing: linear });
  return { frame, transition };
}

const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const removal = (id: string, pose: RectPose) =>
  ({ id: id as NodeId, pose, parent: null, origin: 'edit' }) as unknown as PoseRemoval<RectPose, unknown>;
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
