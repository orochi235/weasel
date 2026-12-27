/** A target's rotation shows no jump where an animation on it is steered or stopped, though rotations do not commute. */
import * as fc from 'fast-check';
import { quatFromAxisAngle, quatMultiply, type Quat } from '@weasel-js/geom/3d';
import { describe, expect, it } from 'vitest';
import { clocked, runs, tally, timeoutFor } from '../pbt.fixture';
import { createTarget, type TargetAxes } from '../target';
import type { PhysicsHandle } from '../types';
import { createCodec } from './codec';

/** [x, qx, qy, qz, qw]: a plain axis, then a rotation. */
const AXES: TargetAxes<number[]> = { count: 5, rotations: [1], to: (v) => v.slice(), from: (a) => Array.from(a) };
const about = (deg: number, x: number, y: number, z: number): Quat => quatFromAxisAngle({ x, y, z }, (deg * Math.PI) / 180);
const pose = (x: number, q: Quat): number[] => [x, ...q];
const REST = pose(0, [0, 0, 0, 1]);
const linear = (u: number) => u;
const soft = { stiffness: 120, damping: 14 };

/** The rotation that takes `a`'s to `b`'s, as radians about each axis. */
function between(a: readonly number[], b: readonly number[]): [number, number, number] {
  const back: Quat = [-a[1]!, -a[2]!, -a[3]!, a[4]!];
  const [x, y, z, w] = quatMultiply(b.slice(1) as unknown as Quat, back) as readonly number[] as [number, number, number, number];
  const s = Math.hypot(x, y, z);
  const k = s < 1e-15 ? 2 : (2 * Math.atan2(s, Math.abs(w)) * (w < 0 ? -1 : 1)) / s;
  return [x * k, y * k, z * k];
}
/** How far apart two poses show, in radians, or in the plain axis's units where that is more. */
const gap = (a: readonly number[], b: readonly number[]): number =>
  Math.max(Math.hypot(...between(a, b)), Math.abs(a[0]! - b[0]!));

function box(start = REST) {
  const h = clocked();
  let value = start;
  const target = createTarget<number[]>({ get: () => value, set: (v) => { value = v; }, axes: AXES });
  /** Runs `change`, and expects what shows not to jump, neither then nor once a frame has read it. */
  const steady = (change: () => void): void => {
    const before = target.read();
    change();
    expect(gap(before, target.read())).toBeLessThan(1e-6);
    h.at(h.now() + 1e-4);
    expect(gap(before, target.read())).toBeLessThan(1e-4);
  };
  const play = (ms: number): void => { for (const end = h.now() + ms; h.now() < end;) h.at(h.now() + 10); };
  /** How fast it turns and moves, a second, over the next instant. */
  const rate = (): number[] => {
    const a = target.read();
    const dt = 1e-3;
    h.at(h.now() + dt);
    const b = target.read();
    return [...between(a, b), b[0]! - a[0]!].map((d) => (d * 1000) / dt);
  };
  return { ...h, target, steady, play, rate };
}

const X = pose(10, about(90, 1, 0, 0));
const Y = pose(-10, about(90, 0, 1, 0));
const Z = pose(5, about(70, 0, 0, 1));
/** Half of `ω` a second: a rotation's rate of change where it stands at rest. */
const spin = (x: number, y: number, z: number): number[] => [0, x / 2, y / 2, z / 2, 0];

describe('a spring on a rotation sent elsewhere', () => {
  it('goes on from where it shows', () => {
    const { animator, target, steady, play } = box();
    const spring = animator.spring({ target, to: X, ...soft }) as PhysicsHandle<number[]>;
    play(100);
    steady(() => spring.setTarget(Y));
    play(100);
    steady(() => spring.setTarget(Z));
    play(5000);
    expect(gap(target.read(), Z)).toBeLessThan(0.02);
  });

  it('goes on from where it shows, started away from the committed value', () => {
    const { animator, target, steady, play } = box();
    const spring = animator.spring({ target, from: Z, to: X, ...soft }) as PhysicsHandle<number[]>;
    expect(gap(target.read(), Z)).toBeLessThan(1e-6);
    play(100);
    steady(() => spring.setTarget(Y));
  });

  it('keeps turning as fast', () => {
    const { animator, target, play, rate } = box();
    const spring = animator.spring({ target, from: Z, to: X, ...soft }) as PhysicsHandle<number[]>;
    play(100);
    const before = rate();
    spring.setTarget(Y);
    rate().forEach((r, i) => expect(r).toBeCloseTo(before[i]!, 1));
  });

  it('goes on from where it shows over an offset waiting beside a hold', () => {
    const { animator, target, steady, play } = box();
    animator.hold({ target, value: Z });
    play(10);
    const spring = animator.spring({ target, from: Y, to: X, ...soft }) as PhysicsHandle<number[]>;
    const tween = animator.tween({ target, from: X, to: Y, ms: 100, easing: linear });
    play(50);
    tween.cancel();
    play(10);
    steady(() => spring.setTarget(Y));
  });

  it('goes on from where it shows after a push', () => {
    const { animator, target, steady, play } = box();
    const spring = animator.spring({ target, to: X, ...soft }) as PhysicsHandle<number[]>;
    play(100);
    steady(() => spring.setVelocity(spin(0, 4, 1)));
    play(50);
    steady(() => spring.setTarget(Y));
  });
});

describe('an animation on a rotation canceled under a hold', () => {
  it('leaves a split spring showing what it did', () => {
    const { animator, target, steady, play } = box();
    animator.hold({ target, value: Z });
    play(10);
    const spring = animator.spring({ target, from: Y, to: X, ...soft });
    expect(gap(target.read(), pose(5 - 10, quatMultiply(about(90, 0, 1, 0), about(70, 0, 0, 1))))).toBeLessThan(1e-6);
    play(100);
    steady(() => spring.cancel());
  });

  it('leaves a tween from elsewhere showing what it did', () => {
    const { animator, target, steady, play } = box();
    animator.hold({ target, value: Z });
    play(10);
    const tween = animator.tween({ target, from: Y, to: X, ms: 200, easing: linear });
    play(100);
    steady(() => tween.cancel());
  });

  it('puts a second offset outside the one waiting there', () => {
    const { animator, target, steady, play } = box();
    animator.hold({ target, value: Z });
    play(10);
    for (const velocity of [spin(8, 0, 0), spin(0, 8, 0)]) {
      const coast = animator.physics({ target, to: null, velocity });
      play(100);
      steady(() => coast.cancel());
    }
  });

  it('hands a path that interrupts it the value it will start from, asked for once', () => {
    const { animator, target, play } = box();
    animator.hold({ target, value: Z });
    play(10);
    const coast = animator.physics({ target, to: null, velocity: spin(0, 0, 8) });
    animator.spring({ target, from: Y, to: X, ...soft, cancelKey: 'k' });
    play(100);
    coast.cancel();
    play(10);
    let asked = 0;
    animator.tween({
      target, to: REST, ms: 100, cancelKey: 'k', interpolator: (from) => { asked += 1; return (u) => (u < 1 ? from : REST); },
    });
    expect(asked).toBe(1);
  });
});

describe('a spring on a rotation let go to coast', () => {
  it.each([['alone', false], ['under a hold', true]])('goes on from where it shows, %s', (_, held) => {
    const { animator, target, steady, play } = box();
    if (held) animator.hold({ target, value: Z });
    play(10);
    const spring = animator.spring({ target, from: Y, to: X, ...soft }) as PhysicsHandle<number[]>;
    play(100);
    steady(() => spring.setTarget(null));
    play(50);
    steady(() => spring.setTarget(Z));
  });

  it('keeps turning as fast', () => {
    const { animator, target, play, rate } = box();
    const spring = animator.spring({ target, from: Y, to: X, ...soft }) as PhysicsHandle<number[]>;
    play(100);
    const before = rate();
    spring.setTarget(null);
    rate().forEach((r, i) => expect(r).toBeCloseTo(before[i]!, 1));
  });
});

describe('a tween on a rotation from elsewhere', () => {
  it('shows its whole offset on every frame, played backward too', () => {
    const { animator, target, play, at, now } = box();
    const tween = animator.tween({ target, from: Y, to: X, ms: 200, easing: linear });
    expect(gap(target.read(), Y)).toBeLessThan(1e-6);
    at(now() + 1e-4);
    expect(gap(target.read(), Y)).toBeLessThan(1e-4);
    play(100);
    const half = target.read();
    const turned = Math.hypot(...between(Y, X));
    expect(Math.hypot(...between(Y, half))).toBeCloseTo(turned / 2, 3);
    expect(Math.hypot(...between(half, X))).toBeCloseTo(turned / 2, 3);
    play(50);
    tween.setTimeScale(-1);
    play(50);
    expect(gap(target.read(), half)).toBeLessThan(1e-6);
  });
});

describe('two rotations on one subject played back to their start', () => {
  it('compose in the order they were last cued once they play forward again', () => {
    const codec = createCodec();
    const on = {};
    const start = { axes: 4, on, clock: 1, to: [0, 0, 0, 1], velocity: [0, 0, 0, 0], stiffness: 120, damping: 14, mass: 1, rotations: [0] };
    const a = X.slice(1);
    const slot = codec.spring({ ...start, id: 1, from: a });
    codec.spring({ ...start, id: 2, from: Y.slice(1) });
    codec.recue(1, a, [0, 0, 0, 0], [0, 0, 0, 1]);
    const shown = (): number[] => [0, ...slot.cols.subarray(slot.at, slot.at + 4)];
    const both = [0, ...quatMultiply(Y.slice(1) as unknown as Quat, a as unknown as Quat)];
    codec.frame(0);
    expect(gap(shown(), both)).toBeLessThan(1e-6);
    codec.frame(50);
    codec.rate(1, -1);
    codec.frame(60);
    expect(gap(shown(), both)).toBeLessThan(1e-6);
    codec.rate(1, 1);
    codec.frame(1e-3);
    expect(gap(shown(), both)).toBeLessThan(1e-4);
  });
});

describe('a rotation steered at random', () => {
  const turn = fc.tuple(fc.integer({ min: -170, max: 170 }), fc.integer({ min: -3, max: 3 }), fc.integer({ min: -3, max: 3 }), fc.integer({ min: 1, max: 3 }));
  const place = fc.tuple(fc.integer({ min: -50, max: 50 }), turn).map(([x, [deg, ax, ay, az]]) => {
    const n = Math.hypot(ax, ay, az);
    return pose(x, about(deg, ax / n, ay / n, az / n));
  });
  const speed = fc.integer({ min: -6, max: 6 });
  const step = fc.oneof(
    { weight: 3, arbitrary: place.map((to) => ({ do: 'send' as const, to })) },
    { weight: 1, arbitrary: fc.constant({ do: 'coast' as const }) },
    { weight: 1, arbitrary: fc.tuple(speed, speed, speed).map(([x, y, z]) => ({ do: 'push' as const, velocity: spin(x, y, z) })) },
    { weight: 1, arbitrary: fc.constant({ do: 'release' as const }) },
  );
  const RUNS = 60;

  it('never jumps', async () => {
    const seen = tally();
    await fc.assert(fc.property(place, fc.option(place), place, fc.option(place), fc.array(step, { minLength: 1, maxLength: 5 }), (start, from, to, over, steps) => {
      const { animator, target, steady, play } = box(start);
      const hold = over && animator.hold({ target, value: over });
      play(10);
      const spring = animator.spring({ target, to, ...(from && { from }), ...soft }) as PhysicsHandle<number[]>;
      let held = hold !== null;
      for (const s of steps) {
        play(40);
        if (s.do === 'send') steady(() => spring.setTarget(s.to));
        else if (s.do === 'coast') steady(() => spring.setTarget(null));
        else if (s.do === 'push') steady(() => spring.setVelocity(s.velocity));
        else if (held) {
          held = false;
          steady(() => hold!.release({ commit: true }));
        } else continue;
        seen.count(s.do);
      }
      play(40);
      steady(() => spring.cancel());
    }), runs(RUNS));
    for (const what of ['send', 'coast', 'push', 'release']) seen.atLeast(what, 5);
  }, timeoutFor(RUNS, 50));
});
