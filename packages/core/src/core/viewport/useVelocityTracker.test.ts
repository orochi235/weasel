import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useVelocityTracker } from './useVelocityTracker';
import { createVelocityTracker } from './createVelocityTracker';

describe('useVelocityTracker', () => {
  it('returns zero velocity with no samples', () => {
    const { result } = renderHook(() => useVelocityTracker());
    expect(result.current.getVelocity()).toEqual({ vx: 0, vy: 0 });
  });

  it('returns zero velocity with one sample (need two for delta)', () => {
    const { result } = renderHook(() => useVelocityTracker());
    result.current.record(10, 5, 1000);
    expect(result.current.getVelocity()).toEqual({ vx: 0, vy: 0 });
  });

  it('computes average velocity over recorded samples', () => {
    const { result } = renderHook(() => useVelocityTracker());
    result.current.record(10, 4, 1000);
    result.current.record(10, 4, 1050);
    result.current.record(10, 4, 1100);
    // total dx=20, dy=8 over 100ms
    const v = result.current.getVelocity();
    expect(v.vx).toBeCloseTo(0.2);
    expect(v.vy).toBeCloseTo(0.08);
  });

  it('counts a move by the share of it inside the last 100ms', () => {
    const { result } = renderHook(() => useVelocityTracker());
    result.current.record(100, 100, 900);  // older than 100ms ago
    result.current.record(10, 4, 1050);
    result.current.record(10, 4, 1100);
    // The move to 1050 began at 900, so a third of it falls after 1000.
    const v = result.current.getVelocity();
    expect(v.vx).toBeCloseTo((10 / 3 + 10) / 100);
    expect(v.vy).toBeCloseTo((4 / 3 + 4) / 100);
  });

  it('reset clears all samples', () => {
    const { result } = renderHook(() => useVelocityTracker());
    result.current.record(10, 5, 1000);
    result.current.record(10, 5, 1050);
    result.current.reset();
    expect(result.current.getVelocity()).toEqual({ vx: 0, vy: 0 });
  });

  it('measures to the release time, so a pause before letting go slows the throw', () => {
    const { result } = renderHook(() => useVelocityTracker());
    result.current.record(10, 0, 0);
    result.current.record(10, 0, 10);
    expect(result.current.getVelocity(10).vx).toBeCloseTo(1);
    // 10 px moved between the samples, then the pointer held still until 95 ms.
    expect(result.current.getVelocity(95).vx).toBeCloseTo(10 / 95);
  });

  it('measures a lone move in the window by the part of it made there', () => {
    const { result } = renderHook(() => useVelocityTracker());
    result.current.record(10, 0, 0);
    result.current.record(10, 0, 50);
    result.current.record(30, 0, 140);
    // 80 of the 90 ms the move to 140 took are in the window before 160.
    expect(result.current.getVelocity(160).vx).toBeCloseTo((30 * 80 / 90) / 100);
    // Moves slower than one per 100ms still read as moving.
    result.current.reset();
    result.current.record(10, 0, 0);
    result.current.record(20, 0, 150);
    expect(result.current.getVelocity().vx).toBeCloseTo(20 / 150);
  });

  it('never picks an old move back up while the pointer rests, nor jumps as the window slides', () => {
    const { result } = renderHook(() => useVelocityTracker());
    result.current.record(0, 0, 0);
    result.current.record(40, 0, 50);
    result.current.record(0, 0, 100);
    let before = result.current.getVelocity(100).vx;
    expect(before).toBeCloseTo(0.4);
    for (let now = 101; now <= 260; now++) {
      const { vx } = result.current.getVelocity(now);
      expect(vx).toBeLessThanOrEqual(before);
      expect(before - vx).toBeLessThan(0.01);
      before = vx;
    }
    expect(result.current.getVelocity(150).vx).toBe(0);
    expect(result.current.getVelocity(151).vx).toBe(0);
  });

  it('keeps the speed of a long move when a short one follows it', () => {
    const { result } = renderHook(() => useVelocityTracker());
    result.current.record(0, 0, 0);
    result.current.record(90, 0, 90);
    result.current.record(1, 0, 101);
    expect(result.current.getVelocity(101).vx).toBeCloseTo(0.9);
  });
});

describe('createVelocityTracker with a window of its own', () => {
  it('averages over that window, and refuses one that is not a positive number', () => {
    const t = createVelocityTracker({ windowMs: 40 });
    t.record(0, 0, 0);
    t.record(10, 0, 50);
    t.record(10, 0, 60);
    // Only the last 40ms count: all of the 10-unit move ending at 60, and 30/50 of the one ending at 50.
    expect(t.getVelocity(60).vx).toBeCloseTo((10 + 10 * (30 / 50)) / 40, 9);
    for (const windowMs of [0, -1, Number.NaN, Infinity]) {
      expect(() => createVelocityTracker({ windowMs })).toThrow(RangeError);
    }
  });
});
