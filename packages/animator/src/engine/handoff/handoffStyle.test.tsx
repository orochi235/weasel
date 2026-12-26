import { describe, expect, it } from 'vitest';
import { act } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import type { PhysicsHandle } from '../../types';
import { createElementTarget, type ElementStyle } from '../../elementTarget';
import { FakeAnimation, setup } from './testing/fakeAnimate';

/** An element target over a number, shown as `style`, whose `animate` makes fakes. */
function styled(timeline: { now: number }, style: (v: number) => ElementStyle) {
  const el = document.createElement('div');
  const made: FakeAnimation[] = [];
  (el as unknown as { animate: unknown }).animate = (frames: Record<string, string | number>[], o: { duration: number }) => {
    const a = new FakeAnimation(frames, o.duration, timeline);
    made.push(a);
    return a;
  };
  return { target: createElementTarget({ element: el, value: 0, style }), made };
}

describe('a run handed to the compositor', () => {
  it('keyframes a property the style inherits', () => {
    const { timeline, animator } = setup();
    const e = styled(timeline, (v) => Object.create({ opacity: v }) as ElementStyle);
    act(() => { animator.tween({ target: e.target, to: 1, ms: 1000, easing: linear, compositor: 'require' }); });
    expect(e.made).toHaveLength(1);
    const ks = e.made[0]!.keyframes;
    expect(ks[0]).toMatchObject({ opacity: 0, offset: 0 });
    expect(ks[ks.length - 1]).toMatchObject({ opacity: 1, offset: 1 });
  });

  it('keeps the samples a nonlinear style needs, though its axes move in a straight line', () => {
    const { timeline, animator } = setup();
    const e = styled(timeline, (v) => ({ opacity: 4 * v * (1 - v) }));
    act(() => { animator.tween({ target: e.target, to: 1, ms: 1000, easing: linear, compositor: 'auto' }); });
    expect(e.made).toHaveLength(1);
    const opacities = e.made[0]!.keyframes.map((k) => Number(k.opacity));
    expect(Math.max(...opacities)).toBeCloseTo(1, 2);
    expect(opacities.length).toBeGreaterThan(3);
  });

  it('drops the samples of a style that moves in a straight line', () => {
    const { timeline, animator } = setup();
    const e = styled(timeline, (v) => ({ transform: `translateX(${v * 100}px) rotate(${v * 90}deg)`, opacity: v }));
    act(() => { animator.tween({ target: e.target, to: 1, ms: 1000, easing: linear, compositor: 'auto' }); });
    expect(e.made[0]!.keyframes).toHaveLength(2);
  });

  it('keeps every sample of a matrix(), which a browser does not blend number by number', () => {
    const { timeline, animator } = setup();
    const e = styled(timeline, (v) => ({ transform: `matrix(1, 0, 0, 1, ${v * 100}, 0)` }));
    act(() => { animator.tween({ target: e.target, to: 1, ms: 100, easing: linear, compositor: 'auto' }); });
    expect(e.made[0]!.keyframes.length).toBeGreaterThan(2);
  });
});

/** Opacity alone at 0, with a background color past it, as a card that fades in. */
const card = (v: number): ElementStyle => (v > 0 ? { opacity: v, backgroundColor: 'red' } : { opacity: v });

describe('a run whose style names a main-thread property only after its start', () => {
  it('is refused the compositor before it interrupts what holds its key', () => {
    const { timeline, animator, step } = setup();
    const e = styled(timeline, card);
    const events: string[] = [];
    act(() => {
      animator.watch((ev) => { events.push(ev.type); });
      animator.tween({ target: e.target, to: 0.5, ms: 1000, cancelKey: 'k' });
    });
    step(0);
    step(100);
    expect(() => animator.tween({ target: e.target, to: 1, ms: 1000, cancelKey: 'k', compositor: 'require' })).toThrow(/backgroundColor/);
    expect(events).not.toContain('interrupt');
    expect(animator.live()).toHaveLength(1);
    expect(e.made).toHaveLength(0);
  });

  it("runs on the main thread under 'auto'", () => {
    const { timeline, animator, step } = setup();
    const e = styled(timeline, card);
    act(() => { animator.tween({ target: e.target, to: 1, ms: 1000, easing: linear, compositor: 'auto' }); });
    expect(e.made).toHaveLength(0);
    step(0);
    step(500);
    expect(e.target.read()).toBeCloseTo(0.5, 6);
  });
});

describe('a handed-off spring redirected to where its style needs the main thread', () => {
  const tall = (v: number): ElementStyle => (v > 150 ? { opacity: 1, backgroundColor: 'red' } : { opacity: v / 1000 });

  it("is taken back to the main thread under 'auto', and goes where it was sent", () => {
    const { timeline, animator, step } = setup();
    const e = styled(timeline, tall);
    let h!: PhysicsHandle<number>;
    act(() => { h = animator.physics({ target: e.target, to: 100, compositor: 'auto' }); });
    expect(e.made).toHaveLength(1);
    step(0);
    step(50);
    act(() => { h.setTarget(200); });
    expect(e.made).toHaveLength(1);
    expect(e.made[0]!.canceled).toBe(true);
    expect(animator.live().some((r) => r.compositor)).toBe(false);
    for (let i = 0; i < 300; i++) step(16);
    expect(e.target.read()).toBeCloseTo(200, 1);
  });

  it("throws under 'require', and leaves the run as it was", () => {
    const { timeline, animator, step } = setup();
    const e = styled(timeline, tall);
    let h!: PhysicsHandle<number>;
    act(() => { h = animator.physics({ target: e.target, to: 100, compositor: 'require' }); });
    step(0);
    step(50);
    expect(() => h.setTarget(200)).toThrow(/backgroundColor/);
    expect(() => h.setVelocity(100000)).toThrow(/backgroundColor/);
    expect(e.made).toHaveLength(1);
    expect(e.made[0]!.canceled).toBe(false);
    expect(animator.live()[0]).toMatchObject({ compositor: true });
    for (let i = 0; i < 300; i++) step(16);
    expect(e.target.read()).toBeCloseTo(100, 1);
  });
});
