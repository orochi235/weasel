import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from './createHostedAnimator';

function setup() {
  let now = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  const at = (t: number): void => { now = t; hosted.tick(t); };
  return { animator: hosted.animator, at };
}

describe('animator.loop whose pass leaves without calling next', () => {
  it('cancels the loop when its pass is canceled', () => {
    const { animator, at } = setup();
    const done = vi.fn();
    animator.loop(
      (_i, next) => animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {}, onDone: next, cancelKey: 'pass' }),
      { count: 3, onDone: done },
    );
    at(0);
    animator.cancelKey('pass');
    at(16);
    at(32);
    expect(animator.isActive()).toBe(false);
    expect(done).not.toHaveBeenCalled();
  });

  it("cancels a tweenLoop whose pass's onTick threw", () => {
    const { animator, at } = setup();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let ticks = 0;
    animator.tweenLoop({
      from: 0, to: 1, ms: 100,
      onTick: () => { ticks++; if (ticks === 2) throw new Error('tick'); },
    });
    for (const t of [0, 16, 32, 48]) {
      try { at(t); } catch { /* the throw is the pass's */ }
    }
    expect(animator.isActive()).toBe(false);
    error.mockRestore();
  });

  it('runs on through a nested loop, which leaves before it calls its onDone', () => {
    const { animator, at } = setup();
    const passes: number[] = [];
    animator.loop(
      (i, next) => {
        passes.push(i);
        return animator.loop(
          (_j, inner) => animator.tween({ from: 0, to: 1, ms: 20, onTick: () => {}, onDone: inner }),
          { count: 1, onDone: next },
        );
      },
      { count: 2 },
    );
    for (let t = 0; t <= 200; t += 10) at(t);
    expect(passes).toEqual([0, 1]);
    expect(animator.isActive()).toBe(false);
  });
});
