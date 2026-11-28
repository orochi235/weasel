import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { useAnimator } from '@weasel-js/animator/react';
import { createPoseOverrides } from '../core/scene/poseOverrides';
import type { PoseRemoval } from '../core/scene/poseWrites';
import type { NodeId, RectPose } from '../core/scene/types';
import { createDepartures } from './departures';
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
