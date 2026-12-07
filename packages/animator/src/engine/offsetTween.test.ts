import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

describe("a target tween's interpolator", () => {
  it('is retired, not shown, when a sample has the wrong count of axes', () => {
    const { animator, tick } = hosted();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let value = [0, 0];
    const target = createTarget({ get: () => value, set: (v: number[]) => { value = v; } });
    const seen: number[][] = [];
    const h = animator.tween({
      target, to: [10, 10], ms: 100, easing: (t) => t,
      interpolator: (a, b) => (u) => (u > 0 && u < 1 ? [5] : u === 0 ? a : b),
      onTick: (v) => seen.push(v),
    });
    tick(0);
    tick(50);
    tick(60);
    error.mockRestore();
    expect(animator.live().map((a) => a.id)).not.toContain(h.id);
    for (const v of [...seen, target.read()]) expect(v.every((x) => Number.isFinite(x))).toBe(true);
  });
});

describe('a target tween whose interpolator factory throws', () => {
  it('leaves the tween it would have replaced running', () => {
    const { animator, tick } = hosted();
    let value = 0;
    const target = createTarget({ get: () => value, set: (v: number) => { value = v; } });
    const first = animator.tween({ target, to: 100, ms: 100, cancelKey: 'k' });
    tick(0);
    tick(30);
    expect(() => animator.tween({
      target, from: 0, to: 50, ms: 100, cancelKey: 'k',
      interpolator: () => { throw new Error('no path'); },
    })).toThrow('no path');
    expect(animator.live().map((a) => a.id)).toContain(first.id);
  });
});

describe("a target tween's path that throws after its first sample", () => {
  it('starts, and leaves the target free once the throw retires it', () => {
    const { animator, tick } = hosted();
    const other = hosted();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let value = 0;
    const target = createTarget({ get: () => value, set: (v: number) => { value = v; } });
    let calls = 0;
    expect(() => animator.tween({
      target, from: 0, to: 10, ms: 100,
      interpolator: () => (u) => { calls += 1; if (calls > 1) throw new Error('once'); return u * 10; },
    })).not.toThrow();
    tick(0);
    tick(50);
    error.mockRestore();
    expect(() => other.animator.tween({ target, to: 20, ms: 100 })).not.toThrow();
  });
});
