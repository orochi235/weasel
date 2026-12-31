import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { RECT_POSE_DESCRIPTOR } from '@weasel-js/core';
import { linear } from '@weasel-js/geom';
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

describe('d3Bind transition — a custom tween with no interpolate', () => {
  it('tweens a numeric array as the animator does, to its end', async () => {
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }]));
    const seen: unknown[] = [];
    let end!: Promise<void>;
    act(() => {
      end = s.bind([{ id: 'a', x: 0 }]).transition().duration(100).ease(linear)
        .tween({ name: 'c', from: () => [0, 0], to: () => [10, 5], apply: (_d, _id, v) => void seen.push(v) })
        .on('interrupt', () => void seen.push('interrupt')).end();
    });
    s.play(200);
    await end;
    expect(seen).not.toContain('interrupt');
    expect(seen.at(-1)).toEqual([10, 5]);
  });
});

describe('d3Bind transition — a lerp that cannot pair two poses', () => {
  const picky = {
    ...RECT_POSE_DESCRIPTOR,
    lerp: (a: Pose, b: Pose, t: number): Pose => {
      if (a.width !== b.width) throw new Error('incompatible shapes');
      return RECT_POSE_DESCRIPTOR.lerp!(a, b, t) as Pose;
    },
  } as unknown as PoseDescriptor<Pose>;

  it('lands the node on its new pose and ends, as d3 does for values it cannot interpolate', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const s = createTransitionRig(picky);
    act(() => void s.bind([{ id: 'a', x: 0 }]));
    const events: string[] = [];
    let end!: Promise<void>;
    act(() => {
      end = s.bind([{ id: 'a', x: 100, w: 20 }]).transition().duration(100).ease(linear)
        .on('interrupt', () => void events.push('interrupt')).on('end', () => void events.push('end')).end();
    });
    s.play(200);
    await end;
    expect(s.pose('a')).toMatchObject({ x: 100, width: 20 });
    expect(events).toEqual(['end']);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
