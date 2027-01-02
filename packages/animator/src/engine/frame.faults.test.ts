import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import { createTargetTable } from '../targetTable';
import type { AnimatorEvent } from '../types';

/** An animator on frames the test runs, a tween beside whatever the test starts, and its events. */
function rig() {
  let now = 0;
  let asked = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => { asked += 1; } });
  const events: AnimatorEvent[] = [];
  hosted.animator.watch((e) => { events.push(e); });
  const seen: number[] = [];
  const beside = hosted.animator.tween({ from: 0, to: 100, ms: 100, easing: 'linear', onTick: (v) => seen.push(v) });
  let value = 0;
  const target = createTarget({ get: () => value, set: (v: number) => { value = v; } });
  /** Runs a frame at `t`, answering whether it asked for another. */
  const tick = (t: number): boolean => {
    now = t;
    const before = asked;
    hosted.tick(t);
    return asked > before;
  };
  return { animator: hosted.animator, beside: beside.id, events, seen, target, value: () => value, tick };
}

describe('a frame whose voices or holds throw', () => {
  it('retires a hold whose value throws and keeps the rest running', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = rig();
    let bad = false;
    r.animator.hold({ target: r.target, value: () => { if (bad) throw new Error('bad hold'); return 5; } });
    r.tick(0);
    bad = true;
    expect(r.tick(20)).toBe(true);
    expect(r.events.some((e) => e.type === 'error' && e.animation.kind === 'hold')).toBe(true);
    expect(r.animator.live().some((a) => a.kind === 'hold')).toBe(false);
    r.tick(50);
    expect(r.seen.at(-1)).toBeCloseTo(50);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it('retires a target tween whose interpolate throws and keeps the rest running', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = rig();
    r.tick(0);
    r.animator.tween({
      target: r.target, to: 10, ms: 100,
      interpolate: (a, b, u) => { if (u > 0) throw new Error('bad path'); return a + (b - a) * u; },
    });
    expect(r.tick(20)).toBe(true);
    expect(r.events.some((e) => e.type === 'error' && e.animation.kind === 'tween' && r.animator.live().every((a) => a.id !== e.animation.id))).toBe(true);
    r.tick(50);
    expect(r.seen.at(-1)).toBeCloseTo(50);
    errors.mockRestore();
  });

  it('retires a target tween whose easing throws and keeps the rest running', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = rig();
    r.tick(0);
    r.animator.tween({ target: r.target, to: 10, ms: 100, easing: (u) => { if (u > 0) throw new Error('bad ease'); return u; } });
    expect(r.tick(20)).toBe(true);
    expect(r.events.filter((e) => e.type === 'error')).toHaveLength(1);
    r.tick(50);
    expect(r.seen.at(-1)).toBeCloseTo(50);
    errors.mockRestore();
  });
});

it('keeps unrelated animations running when a target table show throws', () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const r = rig();
    const table = createTargetTable({ axes: 1, show: () => { throw new Error('table show'); } });
    const target = table.target(table.add([0]));
    r.animator.tween({ target, to: [10], ms: 100 });
    expect(r.tick(0)).toBe(true);
    expect(target.active).toBe(false);
    r.tick(50);
    expect(r.seen.at(-1)).toBeCloseTo(50);
    expect(errors).toHaveBeenCalledTimes(1);
  } finally {
    errors.mockRestore();
  }
});

describe('a frame whose targets throw as they are shown', () => {
  it('keeps the loop running when stopping what moves a target whose show threw throws too', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = rig();
    r.tick(0);
    let value = 0;
    let other = 0;
    const bad = createTarget({
      get: () => value,
      set: (v: number) => { if (v !== 10) throw new Error('bad set'); value = v; },
      show: (v) => { if (v > 1) throw new Error('bad show'); },
    });
    const good = createTarget({ get: () => other, set: (v: number) => { other = v; } });
    r.animator.tween({ target: bad, to: 10, ms: 100, easing: 'linear' });
    r.animator.tween({ target: good, to: 10, ms: 100, easing: 'linear' });
    expect(r.tick(20)).toBe(true);
    expect(bad.active).toBe(false);
    expect(good.active).toBe(true);
    expect(r.tick(50)).toBe(true);
    expect(r.seen.at(-1)).toBeCloseTo(50);
    errors.mockRestore();
  });

  it('keeps the loop running and stops what moves the targets whose publish threw', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = rig();
    r.tick(0);
    let value = 0;
    let published = 0;
    const bad = createTarget({
      get: () => value,
      set: (v: number) => { value = v; },
      show: () => {},
      publish: () => { published += 1; throw new Error('bad publish'); },
    });
    r.animator.tween({ target: bad, to: 10, ms: 100, easing: 'linear' });
    expect(r.tick(20)).toBe(true);
    expect(bad.active).toBe(false);
    const after = published;
    r.tick(50);
    expect(published).toBe(after);
    expect(r.seen.at(-1)).toBeCloseTo(50);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it('logs a throw from the publish of a target that has just come to rest', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = rig();
    r.tick(0);
    let value = 0;
    let bad = false;
    const target = createTarget({
      get: () => value,
      set: (v: number) => { value = v; },
      show: () => {},
      publish: () => { if (bad) throw new Error('bad publish'); },
    });
    r.animator.tween({ target, to: 10, ms: 10, easing: 'linear' });
    r.tick(5);
    bad = true;
    r.tick(20);
    r.tick(30);
    expect(errors.mock.calls.flat().some((x) => x instanceof Error && x.message === 'bad publish')).toBe(true);
    errors.mockRestore();
  });
});

describe("a target whose getter throws while it is shown", () => {
  it('stops what moves it and keeps the frame and the rest running', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = rig();
    let bad = false;
    let value = 0;
    const target = createTarget({
      get: () => { if (bad) throw new Error('torn down'); return value; },
      set: (v: number) => { value = v; },
      show: () => {},
    });
    r.animator.tween({ target, to: 10, ms: 100 });
    r.tick(0);
    bad = true;
    expect(() => r.tick(20)).not.toThrow();
    expect(r.animator.live().some((a) => a.kind === 'tween' && a.id !== r.beside)).toBe(false);
    r.tick(50);
    expect(r.seen.at(-1)).toBeCloseTo(50);
    errors.mockRestore();
  });
});
