import { afterEach, describe, expect, it, vi } from 'vitest';
import { RECT_POSE_DESCRIPTOR } from '@weasel-js/core';
import type { PoseDescriptor } from '@weasel-js/core';
import { createTransitionRig, type Pose } from './transitionRig.fixture';

afterEach(() => {
  vi.useRealTimers();
});

const rect = (x: number): Pose => ({ x, y: 0, width: 10, height: 10 });

describe('d3Bind transition — refused for a pose descriptor without lerp', () => {
  const noLerp = { ...RECT_POSE_DESCRIPTOR, lerp: undefined } as unknown as PoseDescriptor<Pose>;

  it('a chained transition is refused again on every end(), having changed nothing', () => {
    const s = createTransitionRig(noLerp);
    const sel = s.binding([{ id: 'a', x: 100 }]).enterFrom(() => rect(0)).join();
    const chained = sel.transition().transition();
    expect(() => chained.end()).toThrow(/lerp/);
    expect(() => chained.end()).toThrow(/lerp/);
    expect(s.x('a')).toBe(100);
  });
});

describe('d3Bind.join — a pose mapper answering undefined', () => {
  it('is refused for an updating datum, as for an entering one, having changed nothing', () => {
    const s = createTransitionRig();
    s.bind([{ id: 'a', x: 5 }]);
    expect(() => s.binding([{ id: 'a', x: 9 }]).pose(() => undefined as never).join()).toThrow(/no pose/);
    expect(s.x('a')).toBe(5);
  });
});
