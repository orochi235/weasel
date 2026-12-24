/** A run handed to the compositor on a target whose setter stores another value than the one it is given. */
import { describe, expect, it } from 'vitest';
import { act } from '@testing-library/react';
import type { PhysicsHandle } from '../../types';
import { element, setup, type FakeAnimation } from './testing/fakeAnimate';

const rounded = (timeline: Parameters<typeof element>[0]) => element(timeline, 0, {}, (v) => ({ x: Math.round(v.x) }));
/** The `translateX` a run's last keyframe shows. */
const endX = (a: FakeAnimation): number => Number(/translateX\((-?[\d.e+-]+)px\)/.exec(String(a.keyframes.at(-1)!.transform))![1]);

describe('a run on the compositor whose setter rounds its destination', () => {
  it('ends a tween where the setter stored it', () => {
    const r = setup();
    const e = rounded(r.timeline);
    act(() => { r.animator.tween({ target: e.target, to: { x: 10.4 }, ms: 100, compositor: 'require' }); });
    expect(endX(e.last())).toBeCloseTo(10, 9);
    r.step(0);
    r.step(100);
    expect(e.inlineX()).toBeCloseTo(10, 9);
  });

  it('ends a spring where the setter stored it, retargeted too', () => {
    const r = setup();
    const e = rounded(r.timeline);
    let spring!: PhysicsHandle<{ x: number }>;
    act(() => { spring = r.animator.spring({ target: e.target, to: { x: 40.4 }, compositor: 'require' }) as PhysicsHandle<{ x: number }>; });
    expect(Math.abs(endX(e.last()) - 40)).toBeLessThan(0.05);
    r.step(0);
    r.step(50);
    act(() => { spring.setTarget({ x: 80.4 }); });
    expect(Math.abs(endX(e.last()) - 80)).toBeLessThan(0.05);
  });

  it('runs a spring whose destination rounds to where it stands on the main thread, and ends it', () => {
    const r = setup();
    const e = rounded(r.timeline);
    let done = 0;
    act(() => { r.animator.spring({ target: e.target, to: { x: 0.4 }, compositor: 'auto', onDone: () => { done += 1; } }); });
    expect(e.made).toHaveLength(0);
    for (let i = 0; i < 20; i++) r.step(16);
    expect(done).toBe(1);
    expect(e.target.read()).toEqual({ x: 0 });
  });
});
