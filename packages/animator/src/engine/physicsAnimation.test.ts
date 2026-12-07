import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import type { PhysicsHandle } from '../types';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

describe('a plain spring', () => {
  it('refuses a preset that is not one of the named tunings, an inherited name included', () => {
    const { animator } = hosted();
    for (const preset of ['bouncy', 'constructor', 'toString']) {
      expect(() => animator.spring({ from: 0, to: 1, preset: preset as never, onTick: () => {} })).toThrow(/preset/);
    }
  });
});

describe('a plain spring given numbers that are not finite', () => {
  it('throws at the call, as a spring on a target does', () => {
    const { animator } = hosted();
    expect(() => animator.spring({ from: 0, to: Number.NaN, onTick: () => {} })).toThrow(/finite/);
    expect(() => animator.spring({ from: Number.NaN, to: 1, onTick: () => {} })).toThrow(/finite/);
    expect(() => animator.physics({ from: [0, 0], to: null, velocity: [Infinity, 0], onTick: () => {} })).toThrow(/finite/);
  });

  it('throws from setTarget and setVelocity', () => {
    const { animator } = hosted();
    const h = animator.physics<number[]>({ from: [0, 0], to: [1, 1], onTick: () => {} });
    expect(() => h.setTarget([Number.NaN, 0])).toThrow(/finite/);
    expect(() => h.setVelocity([0, Infinity])).toThrow(/finite/);
  });
});

describe('a spring steered from its onTick as it lands', () => {
  it('a plain one runs on to the new destination', () => {
    const { animator, tick } = hosted();
    const seen: number[] = [];
    let done = 0;
    let steeredAt = -1;
    const h: PhysicsHandle<number> = animator.physics({
      from: 0, to: 10,
      // Steer on the destination the landing frame hands over.
      onTick: (v) => { seen.push(v); if (v === 10 && steeredAt < 0) { steeredAt = seen.length; h.setTarget(20); } },
      onDone: () => { done += 1; },
    });
    for (let t = 0; t < 5000 && done === 0; t += 16) tick(t);
    expect(steeredAt).toBeGreaterThan(0);
    expect(seen.slice(steeredAt).some((v) => v > 10 && v < 19)).toBe(true);
    expect(seen.at(-1)).toBe(20);
    expect(done).toBe(1);
  });
});

describe('a plain spring landing', () => {
  it('hands onTick one value on that frame, its destination', () => {
    const { animator, tick } = hosted();
    const seen: number[] = [];
    let calls = 0;
    let most = 0;
    let done = false;
    animator.spring({ from: 0, to: 10, onTick: (v) => { calls += 1; seen.push(v); }, onDone: () => { done = true; } });
    for (let t = 0; t < 5000 && !done; t += 16) { calls = 0; tick(t); most = Math.max(most, calls); }
    expect(done).toBe(true);
    expect(most).toBe(1);
    expect(seen.at(-1)).toBe(10);
  });
});
