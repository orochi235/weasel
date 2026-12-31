/** A run handed to the compositor on a target whose setter stores another value than the one it is given. */
import { describe, expect, it } from 'vitest';
import { act } from '@testing-library/react';
import { createElementTarget, type ElementStyle } from '../../elementTarget';
import type { PhysicsHandle } from '../../types';
import { element, FakeAnimation, setup } from './testing/fakeAnimate';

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

  it('ends a tween with a path of its own where that path does', () => {
    const r = setup();
    const e = rounded(r.timeline);
    act(() => {
      r.animator.tween({ target: e.target, to: { x: 10.4 }, ms: 100, compositor: 'require', interpolate: (a, b, u) => ({ x: a.x + (b.x - a.x) * u }) });
    });
    expect(endX(e.last())).toBeCloseTo(10.4, 9);
  });
});

describe('a destination the setter stores where the style needs the main thread', () => {
  /** A number whose setter raises 99 and more to 100, where its style names a color. */
  function raised(timeline: { now: number }) {
    const el = document.createElement('div');
    const made: FakeAnimation[] = [];
    (el as unknown as { animate: unknown }).animate = (frames: Record<string, string | number>[], o: { duration: number }) => {
      made.push(new FakeAnimation(frames, o.duration, timeline));
      return made.at(-1);
    };
    let held = 0;
    const target = createElementTarget({
      element: el, get: () => held, set: (v: number) => { held = v >= 99 ? 100 : v; },
      style: (v: number): ElementStyle => (v >= 99.9 ? { opacity: 1, backgroundColor: 'red' } : { opacity: v / 100 }),
    });
    return { target, made };
  }

  it("runs on the main thread from where it stood under 'auto'", () => {
    const { timeline, animator, step } = setup();
    const e = raised(timeline);
    act(() => { animator.tween({ target: e.target, to: 99.5, ms: 100, easing: (u) => u, compositor: 'auto' }); });
    expect(e.made).toHaveLength(0);
    step(0);
    step(50);
    expect(e.target.read()).toBeCloseTo(50, 6);
    step(50);
    expect(e.target.read()).toBe(100);
  });

  it("throws under 'require', putting back what was committed", () => {
    const { timeline, animator } = setup();
    const e = raised(timeline);
    expect(() => animator.tween({ target: e.target, to: 99.5, ms: 100, compositor: 'require' })).toThrow(/backgroundColor/);
    expect(e.target.committed()).toBe(0);
    expect(animator.live()).toHaveLength(0);
  });

  it('takes a redirected spring back to the main thread, which brings it there', () => {
    const { timeline, animator, step } = setup();
    const e = raised(timeline);
    let h!: PhysicsHandle<number>;
    // Damped so that it never swings past where it is sent.
    act(() => { h = animator.spring({ target: e.target, to: 50, stiffness: 100, damping: 40, compositor: 'auto' }) as PhysicsHandle<number>; });
    expect(e.made).toHaveLength(1);
    step(0);
    step(50);
    act(() => { h.setTarget(99.5); });
    expect(e.made).toHaveLength(1);
    expect(animator.live().some((a) => a.compositor)).toBe(false);
    for (let i = 0; i < 400; i++) step(16);
    expect(e.target.read()).toBe(100);
  });
});
