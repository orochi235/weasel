import { describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { element, setup } from './testing/fakeAnimate';

type Animator = ReturnType<typeof setup>['animator'];
type Target = ReturnType<typeof element>['target'];

const tween = (a: Animator, target: Target, to: number, extra = {}) =>
  a.tween({ target, to: { x: to }, ms: 1000, easing: linear, compositor: 'auto', ...extra });

describe('a run handed to the compositor', () => {
  it('is not taken back by another animator, which is refused first', () => {
    const one = setup();
    const two = setup();
    const e = element(one.timeline);
    act(() => { tween(one.animator, e.target, 100); });
    one.step(0);
    one.step(500);
    expect(() => two.animator.tween({ target: e.target, to: { x: 0 }, ms: 100 })).toThrow(/another animator/);
    expect(() => two.animator.hold({ target: e.target, value: { x: 0 } })).toThrow(/another animator/);
    expect(e.last().canceled).toBe(false);
    expect(one.animator.live()[0]).toMatchObject({ compositor: true });
  });
});

describe('a run taken back to the main thread', () => {
  it('paused while it plays backward, carries on backward to its start', () => {
    const { animator, step, timeline } = setup();
    const e = element(timeline);
    let h: ReturnType<typeof tween>;
    act(() => { h = tween(animator, e.target, 100); });
    step(0);
    step(500);
    act(() => { h.setTimeScale(-1); });
    step(100);
    act(() => { h.pause(); });
    step(100);
    act(() => { e.target.commit(e.target.committed()); });
    act(() => { h.resume(); });
    for (let i = 0; i < 6; i++) step(100);
    expect(e.target.read().x).toBeCloseTo(0, 6);
    expect(e.target.committed().x).toBe(0);
    expect(animator.isActive()).toBe(false);
  });

  it('playing backward under 1 ms from its start, shows where it stands rather than 1 ms in', () => {
    const { animator, step, timeline } = setup();
    const e = element(timeline);
    let h: ReturnType<typeof tween>;
    act(() => { h = tween(animator, e.target, 100); });
    step(0);
    step(0.5);
    act(() => { h.setTimeScale(-1); });
    act(() => { e.target.commit(e.target.committed()); });
    expect(e.last().canceled).toBe(true);
    expect(e.inlineX()).toBeCloseTo(0.05, 6);
  });

  it('playing backward, shows where it stands until the next frame', () => {
    const { animator, step, timeline } = setup();
    const e = element(timeline);
    let h: ReturnType<typeof tween>;
    act(() => { h = tween(animator, e.target, 100); });
    step(0);
    step(500);
    act(() => { h.setTimeScale(-1); });
    step(100);
    act(() => { e.target.commit(e.target.committed()); });
    expect(e.last().canceled).toBe(true);
    expect(e.inlineX()).toBeCloseTo(40, 6);
  });

  it('leaves the table when its onDone throws', () => {
    const { animator, step, timeline } = setup();
    const e = element(timeline);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    act(() => { tween(animator, e.target, 100, { onDone: () => { throw new Error('done'); } }); });
    step(0);
    step(500);
    act(() => { animator.hold({ target: e.target, value: { x: 7 } }); });
    for (let i = 0; i < 6; i++) step(100);
    expect(error).toHaveBeenCalled();
    expect(animator.live().map((r) => r.kind)).toEqual(['hold']);
    error.mockRestore();
  });

  it('leaves the table when what carries it on is retired for a throw', () => {
    const { animator, step, timeline } = setup();
    const e = element(timeline);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let bad = false;
    const easing = (u: number) => { if (bad) throw new Error('easing'); return u; };
    act(() => { tween(animator, e.target, 100, { easing }); });
    step(0);
    step(500);
    act(() => { animator.hold({ target: e.target, value: { x: 7 } }); });
    bad = true;
    for (let i = 0; i < 3; i++) step(100);
    expect(error).toHaveBeenCalled();
    expect(animator.live().map((r) => r.kind)).toEqual(['hold']);
    error.mockRestore();
  });
});

describe('a run whose target setter throws as it is canceled', () => {
  it('still cancels its browser animation and lets go of the target', () => {
    const { animator, step, timeline } = setup();
    let bad = false;
    const e = element(timeline, 0, {}, () => { if (bad) throw new Error('set'); });
    let h: ReturnType<typeof tween>;
    act(() => { h = tween(animator, e.target, 100); });
    step(0);
    step(500);
    bad = true;
    expect(() => act(() => { h.cancel(); })).toThrow('set');
    expect(e.last().canceled).toBe(true);
    expect(animator.isActive()).toBe(false);
    bad = false;
    act(() => { tween(animator, e.target, 0); });
    expect(e.made).toHaveLength(2);
  });
});

describe('a run whose style throws as it is canceled', () => {
  it('still cancels its browser animation and lets go of the target', () => {
    const { animator, step, timeline } = setup();
    let bad = false;
    const e = element(timeline, 0, { get opacity() { if (bad) throw new Error('style'); return 1; } });
    let h: ReturnType<typeof tween>;
    act(() => { h = tween(animator, e.target, 100); });
    step(0);
    step(500);
    bad = true;
    expect(() => act(() => { h.cancel(); })).toThrow('style');
    expect(e.last().canceled).toBe(true);
    bad = false;
    act(() => { tween(animator, e.target, 0); });
    expect(e.made).toHaveLength(2);
  });
});

describe('a run whose continuation throws as it is taken back', () => {
  it('leaves the table and never reports an end', () => {
    const { animator, step, timeline } = setup();
    let bad = false;
    const e = element(timeline, 0, {}, () => { if (bad) throw new Error('set'); });
    let done = 0;
    act(() => { tween(animator, e.target, 100, { onDone: () => { done += 1; } }); });
    step(0);
    step(500);
    bad = true;
    expect(() => act(() => { animator.hold({ target: e.target, value: { x: 7 } }); })).toThrow('set');
    bad = false;
    expect(animator.live().map((r) => r.kind)).not.toContain('tween');
    for (let i = 0; i < 8; i++) step(100);
    expect(done).toBe(0);
    act(() => { tween(animator, e.target, 0); });
    expect(e.made).toHaveLength(2);
  });
});
