import { describe, expect, it, vi } from 'vitest';
import { createClock, declaredSpeed } from './clock';
import type { ClockHandle } from './types';

describe('clock origin, speed and declare', () => {
  it('shows elapsed 0 at its origin', () => {
    const { clock } = createClock({ duration: 3000, origin: -1000 });
    expect(clock.origin).toBe(-1000);
    expect(clock.elapsed).toBe(0);
  });
  it('declare keeps the shown time when the span moves', () => {
    const h = createClock({ duration: 3000, origin: -1000 });
    h.clock.seek(1500);
    h.declare({ duration: 3000, origin: 0 });
    expect(h.clock.origin + h.clock.elapsed).toBe(500);
  });
  it('declare clamps a shown time the new span cannot hold', () => {
    const h = createClock({ duration: 3000 });
    h.clock.seek(2500);
    h.declare({ duration: 1000 });
    expect(h.clock.elapsed).toBe(1000);
  });
  it('declare sets the rate a reset opens at, and leaves the live rate alone', () => {
    const h = createClock({ duration: 3000, rate: 1 });
    h.declare({ duration: 3000, rate: 0 });
    expect(h.clock.rate).toBe(1);
    h.reset();
    expect(h.clock.rate).toBe(0);
    expect(() => createClock({ duration: 3000, seekable: false }).declare({ duration: 3000, rate: -1 })).toThrow(
      RangeError,
    );
  });
  it('declare leaves a playing clock playing', () => {
    const h = createClock({ duration: 3000, rate: 1 });
    h.declare({ duration: 4000 });
    expect(h.clock.rate).toBe(1);
  });
  it('a paused clock offers its declared speed', () => {
    expect(createClock({ speed: 2 }).clock.speed).toBe(2);
    expect(createClock({}).clock.speed).toBe(1);
  });
  it('declare takes up loop and speed, and notifies', () => {
    const h = createClock({ duration: 1000 });
    let n = 0;
    h.clock.subscribe(() => n++);
    h.declare({ duration: 1000, loop: 2, speed: 4 });
    expect(h.clock.loop).toBe(2);
    expect(h.clock.speed).toBe(4);
    expect(n).toBe(1);
  });
  it('declare moves an infinite run to a finite one, clamped', () => {
    const h = createClock({});
    h.clock.seek(5000);
    h.declare({ duration: 2000 });
    expect(h.clock.elapsed).toBe(2000);
  });
  it('places an endless looping run made finite where a duration write does', () => {
    const byWrite = createClock({ loop: true });
    byWrite.clock.seek(7000);
    byWrite.clock.duration = 3000;
    for (const make of [(h: ClockHandle) => h.declare({ duration: 3000, loop: true }), (h: ClockHandle) => h.override({ duration: 3000 })]) {
      const h = createClock({ loop: true });
      h.clock.seek(7000);
      make(h);
      expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([byWrite.clock.elapsed, byWrite.clock.pass, byWrite.clock.phase]);
      expect([h.clock.elapsed, h.clock.pass]).toEqual([7000, 2]);
    }
  });
  it('declare leaves speeds and seekable alone', () => {
    const h = createClock({ speeds: [1, 3], seekable: false });
    h.declare({ duration: 100 });
    expect(h.clock.speeds).toEqual([1, 3]);
    expect(h.clock.seekable).toBe(false);
  });
  it('rejects a bad speed or duration', () => {
    expect(() => createClock({ speed: 0 })).toThrow(RangeError);
    expect(() => createClock({ speed: Number.NaN })).toThrow(RangeError);
    const h = createClock({ duration: 100 });
    expect(() => h.declare({ speed: -1 })).toThrow(RangeError);
    expect(() => h.declare({ duration: 0 })).toThrow(RangeError);
  });
  it('override replaces the span until lifted, and a declare under it changes only what lies beneath', () => {
    const h = createClock({ duration: 1000 });
    h.clock.seek(600);
    h.override({ duration: 4000, origin: -500 });
    expect([h.clock.duration, h.clock.origin, h.clock.origin + h.clock.elapsed]).toEqual([4000, -500, 600]);
    h.declare({ duration: 2000, speed: 3 });
    expect([h.clock.duration, h.clock.origin, h.clock.speed]).toEqual([4000, -500, 3]);
    h.override(null);
    expect([h.clock.duration, h.clock.origin, h.clock.origin + h.clock.elapsed]).toEqual([2000, 0, 600]);
  });
  it('override takes only the fields it gives, and notifies once', () => {
    const h = createClock({ duration: 1000, origin: -200 });
    const heard = vi.fn();
    h.clock.subscribe(heard);
    h.override({ duration: 3000 });
    expect([h.clock.duration, h.clock.origin]).toEqual([3000, -200]);
    expect(heard).toHaveBeenCalledTimes(1);
  });
  it('keeps a shown time that lands on a pass boundary as the end of the pass before', () => {
    const h = createClock({ duration: 4000, loop: true });
    h.clock.seek(3700);
    h.override({ origin: -300 });
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([4000, 0, 1]);
  });
  it('declare leaves a clock at the start of a pass at that start, not the end of the pass before', () => {
    const h = createClock({ duration: 100, loop: 3 });
    h.clock.seek(200);
    h.declare({ duration: 100, loop: 3 });
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([200, 2, 0]);
    h.declare({ duration: 200, loop: 3 });
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([400, 2, 0]);
  });
  it('a loop raised on an ended clock leaves it at the end of its pass, as a declaration does', () => {
    const set = createClock({ duration: 100, loop: 2 });
    set.clock.seek(200);
    set.clock.loop = 3;
    const declared = createClock({ duration: 100, loop: 2 });
    declared.clock.seek(200);
    declared.declare({ duration: 100, loop: 3 });
    for (const { clock } of [set, declared]) {
      expect([clock.elapsed, clock.pass, clock.phase, clock.ended]).toEqual([200, 1, 1, false]);
    }
  });
  it('declare keeps the pass and the shown time within it on a looping clock', () => {
    const h = createClock({ duration: 3000, loop: true });
    h.clock.seek(4500);
    h.declare({ duration: 4000, loop: true });
    expect([h.clock.pass, h.clock.elapsed]).toEqual([1, 5500]);
    h.declare({ duration: 1000, loop: true });
    expect([h.clock.pass, h.clock.phase]).toEqual([1, 1]);
  });
  it('declare turning a loop off shows the same time within the pass', () => {
    const h = createClock({ duration: 3000, loop: true });
    h.clock.seek(4500);
    h.declare({ duration: 4000 });
    expect([h.clock.loop, h.clock.elapsed]).toEqual([false, 1500]);
  });
  it('declare clamps an origin move to the pass it was in', () => {
    const h = createClock({ duration: 1000, loop: true });
    h.clock.seek(1900);
    h.declare({ duration: 1000, loop: true, origin: -500 });
    expect([h.clock.elapsed, h.clock.pass, h.clock.phase]).toEqual([2000, 1, 1]);
  });
  it('declare leaves a loop set since alone while the declared loop stays put', () => {
    const h = createClock({ duration: 3000, loop: true });
    h.clock.loop = false;
    h.declare({ duration: 4000, loop: true });
    expect(h.clock.loop).toBe(false);
    h.declare({ duration: 4000, loop: 2 });
    expect(h.clock.loop).toBe(2);
  });
  it('override leaves a loop set since alone', () => {
    const h = createClock({ duration: 1000 });
    h.clock.loop = true;
    h.override({ duration: 2000 });
    expect(h.clock.loop).toBe(true);
  });
  it('folds a run into its pass when the loop shrinks it', () => {
    const h = createClock({ duration: 3000, loop: true });
    h.clock.seek(4500);
    h.clock.loop = false;
    expect([h.clock.elapsed, h.clock.ended]).toEqual([1500, false]);
    h.clock.loop = 3;
    h.clock.seek(8000);
    h.clock.loop = 2;
    expect([h.clock.pass, h.clock.elapsed]).toEqual([1, 5000]);
  });
  it('reopens at a recorded origin', () => {
    const h = createClock({ duration: 1000, origin: -200 }, { elapsed: 300, rate: 0, origin: -500 });
    expect([h.clock.origin, h.clock.origin + h.clock.elapsed]).toEqual([-500, -200]);
    h.declare({ duration: 1000, origin: -200 });
    expect([h.clock.origin, h.clock.elapsed]).toEqual([-200, 0]);
  });
  it('defaults an omitted speed from the declared rate, not the rate the clock plays at', () => {
    const h = createClock({ duration: 1000, rate: 2 });
    h.clock.rate = 0;
    h.declare({ duration: 2000, rate: 2 });
    expect(h.clock.speed).toBe(2);
    h.clock.rate = -0.5;
    h.declare({ duration: 2000 });
    expect(h.clock.speed).toBe(1);
  });
});

describe('declaredSpeed', () => {
  it('reads `speed`, else `rate` unsigned, else 1, as the clock opens at', () => {
    for (const spec of [{ speed: 0.5, rate: 2 }, { rate: -2 }, { rate: 0 }, {}])
      expect(declaredSpeed(spec)).toBe(createClock(spec).clock.speed);
    expect(declaredSpeed({ rate: -2 })).toBe(2);
    expect(declaredSpeed({})).toBe(1);
  });
});

describe('declare and override store what they take before anyone hears', () => {
  /** Runs `fn` once, from the next notification. */
  const once = (h: ClockHandle, fn: () => void) => {
    const off = h.clock.subscribe(() => {
      off();
      fn();
    });
  };

  it('a reset from a declaration subscriber opens at the declared rate', () => {
    const h = createClock({ duration: 1000 });
    h.clock.seek(500);
    once(h, () => h.reset());
    h.declare({ duration: 1000, rate: 2 });
    expect(h.clock.elapsed).toBe(0);
    expect(h.clock.rate).toBe(2);
  });

  it("a reset from a declaration subscriber opens at the declared run's 'end'", () => {
    const h = createClock({ duration: 1000, start: 'end' });
    // Endless since, so a reset opens at the declared run's end.
    h.clock.loop = true;
    once(h, () => h.reset());
    h.declare({ duration: 500, start: 'end' });
    expect(h.clock.elapsed).toBe(500);
  });

  it('a nested override is the one kept, and a later declare lays it again', () => {
    const h = createClock({ duration: 100 });
    once(h, () => h.override({ duration: 300 }));
    h.override({ duration: 200 });
    expect(h.clock.duration).toBe(300);
    h.declare({ duration: 100 });
    expect(h.clock.duration).toBe(300);
  });

  it('a nested declaration is the one kept, for a later override, reset and declare', () => {
    const h = createClock({ duration: 100, loop: 2 });
    once(h, () => h.declare({ duration: 300, rate: 3, loop: 4 }));
    h.declare({ duration: 200, rate: 2, loop: 3 });
    expect(h.clock.duration).toBe(300);
    expect(h.clock.loop).toBe(4);
    h.override({ origin: 10 });
    expect(h.clock.duration).toBe(300);
    h.override(null);
    h.reset();
    expect(h.clock.rate).toBe(3);
    // Keeping the loop the last declaration gave leaves one set since alone.
    h.clock.loop = 5;
    h.declare({ duration: 300, loop: 4 });
    expect(h.clock.loop).toBe(5);
  });

  it('keeps nothing of a declaration or override it refuses', () => {
    const h = createClock({ duration: 100 });
    expect(() => h.declare({ duration: -1, rate: 2 })).toThrow(RangeError);
    expect(() => h.override({ duration: 0 })).toThrow(RangeError);
    h.reset();
    expect(h.clock.rate).toBe(0);
    h.declare({ duration: 100 });
    expect(h.clock.duration).toBe(100);
  });
});

describe('a duration written to the clock', () => {
  it('stays under an override that gives only an origin, and comes back when the override lifts', () => {
    const h = createClock({ duration: 1000 });
    h.clock.duration = 3000;
    h.clock.seek(2500);
    h.override({ origin: -50 });
    expect([h.clock.duration, h.clock.elapsed]).toEqual([3000, 2550]);
    h.override({ duration: 500 });
    expect(h.clock.duration).toBe(500);
    h.override(null);
    expect(h.clock.duration).toBe(3000);
    const bare = createClock({ duration: 1000 });
    bare.clock.duration = 3000;
    bare.override(null);
    expect(bare.clock.duration).toBe(3000);
  });

  it('stays through a declaration that keeps its duration, and goes with one that changes it', () => {
    const h = createClock({ duration: 1000 });
    h.clock.duration = 3000;
    h.declare({ duration: 1000, origin: 10 });
    expect(h.clock.duration).toBe(3000);
    h.declare({ duration: 2000 });
    expect(h.clock.duration).toBe(2000);
    h.override(null);
    expect(h.clock.duration).toBe(2000);
  });

  it('stays for a run reopened from a record of it', () => {
    const h = createClock({ duration: 1000 }, { elapsed: 2500, rate: 0, duration: 3000 });
    h.override({ origin: 5 });
    expect([h.clock.duration, h.clock.elapsed]).toEqual([3000, 2495]);
  });
});

it.each(['loop write', 'declaration'])('keeps a rounded pass end exact after a %s', (method) => {
  const duration = 100.1;
  const h = createClock({ duration, loop: 4 });
  h.clock.seek(3 * duration, 'end');
  if (method === 'loop write') h.clock.loop = 2;
  else h.declare({ duration, loop: 2 });
  expect(h.clock.elapsed).toBe(2 * duration);
  expect(h.clock.ended).toBe(true);
});

it('keeps the effective duration until the duration override is lifted', () => {
  const h = createClock({ duration: 100 });
  h.override({ duration: 200 });
  h.clock.duration = 300;
  expect(h.clock.duration).toBe(200);
  h.declare({ duration: 100 });
  expect(h.clock.duration).toBe(200);
  h.override(null);
  expect(h.clock.duration).toBe(300);
});
