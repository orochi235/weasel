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
      // Steer on the destination the landing frame hands over.
      onTick: (v) => { seen.push(v); calls += 1; if (v === 10 && steeredAt < 0) { steeredAt = seen.length; h.setTarget(20); } },
      onDone: () => { done += 1; },
    }) as PhysicsHandle<number>;
    for (let t = 0; t < 5000 && done === 0; t += 16) { calls = 0; tick(t); }
    expect(steeredAt).toBeGreaterThan(0);
    expect(seen.slice(steeredAt).some((v) => v > 10 && v < 19)).toBe(true);
    expect(b.value()).toBe(20);
    expect(done).toBe(1);
  });
});

describe('a target spring landing', () => {
  it('hands onTick one value on that frame, its destination', () => {
    const { animator, tick } = hosted();
    const b = box();
    let calls = 0;
    let most = 0;
    let done = false;
    animator.spring({ target: b.target, to: 10, onTick: () => { calls += 1; }, onDone: () => { done = true; } });
    for (let t = 0; t < 5000 && !done; t += 16) { calls = 0; tick(t); most = Math.max(most, calls); }
    expect(done).toBe(true);
    expect(most).toBe(1);
  });
});

describe('a target coast that has settled by its first frame', () => {
  it('hands onTick where it stopped', () => {
    const { animator, tick } = hosted();
    const b = box();
    const seen: number[] = [];
    let done = false;
    animator.physics({ target: b.target, to: null, velocity: 500, onTick: (v) => seen.push(v), onDone: () => { done = true; } });
    tick(60_000);
    expect(done).toBe(true);
    expect(b.value()).toBeGreaterThan(1);
    expect(seen.at(-1)).toBeCloseTo(b.value(), 6);
  });
});

describe("a target spring's rest threshold", () => {
  it('bounds the whole offset, not each of its voices', () => {
    const { animator, tick } = hosted();
    const b = box();
    const seen: number[] = [];
    animator.spring({ target: b.target, from: -0.09, to: 0.09, restThreshold: 0.1, onTick: (v) => seen.push(v) });
    tick(0);
    tick(1);
    expect(Math.abs(seen[0]! - 0.09)).toBeGreaterThan(0.1);
  });
});
