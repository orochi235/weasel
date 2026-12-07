import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

function box() {
  let value = 0;
  return createTarget({ get: () => value, set: (v: number) => { value = v; } });
}

describe('an animation on a target with no end and no onTick, played backward', () => {
  it('a tween of infinite duration completes at its start', () => {
    const { animator, tick } = hosted();
    let done = false;
    const h = animator.tween({ target: box(), from: 0, to: 10, ms: Infinity, onDone: () => { done = true; } });
    tick(0);
    tick(100);
    h.setTimeScale(-1);
    for (let t = 116; t < 400; t += 16) tick(t);
    expect(done).toBe(true);
  });

  it('a spring that never rests completes at its start', () => {
    const { animator, tick } = hosted();
    let done = false;
    const h = animator.spring({ target: box(), from: 0, to: 10, restThreshold: 0, onDone: () => { done = true; } });
    tick(0);
    tick(16);
    tick(100);
    h.setTimeScale(-1);
    for (let t = 116; t < 400; t += 16) tick(t);
    expect(done).toBe(true);
  });
});
