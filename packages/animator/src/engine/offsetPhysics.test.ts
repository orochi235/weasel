import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import type { PhysicsHandle } from '../types';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

function box(start = 0) {
  let value = start;
  return { target: createTarget({ get: () => value, set: (v: number) => { value = v; } }), value: () => value };
}

describe("a quiet target spring whose onDone throws as it lands after a write", () => {
  it('calls onDone once', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { animator, tick } = hosted();
    const b = box();
    let done = 0;
    const h = animator.spring({ target: b.target, to: 10, onDone: () => { done += 1; throw new Error('done'); } }) as PhysicsHandle<number>;
    tick(0);
    tick(16);
    tick(32);
    // Let go to coast and stilled, it lands at the next frame, well ahead of the rest time it slept toward.
    h.setTarget(null);
    h.setVelocity(0);
    for (let t = 48; t < 3000; t += 16) tick(t);
    errors.mockRestore();
    expect(done).toBe(1);
  });
});
