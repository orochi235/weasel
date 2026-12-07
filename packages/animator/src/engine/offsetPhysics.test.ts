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

describe('a target spring steered from its onTick as it lands', () => {
  it('animates to the new destination before it completes', () => {
    const { animator, tick } = hosted();
    const b = box();
    const seen: number[] = [];
    let done = 0;
    let calls = 0;
    let steeredAt = -1;
    const h = animator.spring({
      target: b.target, to: 10,
      // The landing frame hands over the destination after its sample: steer on that second call.
      onTick: (v) => { seen.push(v); calls += 1; if (calls === 2 && steeredAt < 0) { steeredAt = seen.length; h.setTarget(20); } },
      onDone: () => { done += 1; },
    }) as PhysicsHandle<number>;
    for (let t = 0; t < 5000 && done === 0; t += 16) { calls = 0; tick(t); }
    expect(steeredAt).toBeGreaterThan(0);
    expect(seen.slice(steeredAt).some((v) => v > 10 && v < 19)).toBe(true);
    expect(b.value()).toBe(20);
    expect(done).toBe(1);
  });
});
