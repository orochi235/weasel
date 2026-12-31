import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

describe("a target tween's interpolator", () => {
  it('retires a componentwise rotation tween when its sample is not a unit quaternion', () => {
    const { animator, tick } = hosted();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let value = [0, 0, 0, 1];
    const target = createTarget({
      get: () => value, set: (v: number[]) => { value = v; },
      axes: { count: 4, rotations: [0], to: (v) => v.slice(), from: (a) => Array.from(a) },
    });
    const onTick = vi.fn();
    const h = animator.tween({
      target, to: [0, 0, 0, -1], ms: 100, easing: 'linear', onTick,
      interpolate: (a, b, u) => a.map((x, i) => x + (b[i]! - x) * u),
    });
    tick(0);
    onTick.mockClear();
    try {
      tick(50);
      expect(animator.live().map((a) => a.id)).not.toContain(h.id);
      expect(onTick).not.toHaveBeenCalled();
      expect(Math.hypot(...target.read())).toBeCloseTo(1);
    } finally {
      error.mockRestore();
    }
  });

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

describe('a target tween under a hold whose from equals its to', () => {
  it('shows its from offset on top of the hold, decaying to nothing', () => {
    const { animator, tick } = hosted();
    let value = 0;
    const target = createTarget({ get: () => value, set: (v: number) => { value = v; } });
    animator.hold({ target, value: 100 });
    tick(0);
    animator.tween({ target, from: 10, to: 10, ms: 100, easing: (u) => u });
    tick(1);
    expect(target.read()).toBeCloseTo(110, 0);
    tick(51);
    expect(target.read()).toBeCloseTo(104.9, 1);
    tick(200);
    expect(target.read()).toBeCloseTo(100, 6);
  });

  it('shows what it would by the ratio wherever that is defined', () => {
    const { animator, tick } = hosted();
    let value = 0;
    const target = createTarget({ get: () => value, set: (v: number) => { value = v; } });
    animator.hold({ target, value: 100 });
    tick(0);
    animator.tween({ target, from: 30, to: 10, ms: 100, easing: (u) => u });
    tick(1);
    tick(51);
    // The move, 0 to 10, is behind the hold; the 30 its from stood above the committed value shows, 0.51 gone.
    expect(target.read()).toBeCloseTo(114.7, 1);
  });
});

describe('a target tween whose setter rounds its destination', () => {
  it('starts from what the target shows, eased or on a path of its own', () => {
    const { animator, tick } = hosted();
    let value = 0;
    const target = createTarget({ get: () => value, set: (v: number) => { value = Math.round(v); } });
    animator.tween({ target, to: 10.4, ms: 100 });
    expect(target.read()).toBeCloseTo(0, 9);
    animator.cancelAll();
    animator.tween({ target, from: 0, to: 20.4, ms: 100, interpolator: (a, b) => (u) => a + (b - a) * u });
    expect(target.read()).toBeCloseTo(0, 9);
    tick(0);
    tick(200);
    expect(value).toBe(20);
  });
});
