/** A target tween whose interpolator factory throws starts nothing and stops nothing, whatever holds its key. */
import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

type Animator = ReturnType<typeof hosted>['animator'];

function number(start = 0) {
  let value = start;
  return createTarget({ get: () => value, set: (v: number) => { value = v; } });
}

const linear = (u: number) => u;
const line = (from: number, to: number) => (u: number) => from + (to - from) * u;

/** Each way something can hold the key on a target. */
const PRIOR: [string, (a: Animator, target: ReturnType<typeof number>) => { id: number }][] = [
  ['a tween', (a, target) => a.tween({ target, to: 100, ms: 100, easing: linear, cancelKey: 'k' })],
  ['a tween from elsewhere', (a, target) => a.tween({ target, from: -40, to: 100, ms: 100, easing: linear, cancelKey: 'k' })],
  ['a spring', (a, target) => a.spring({ target, to: 100, cancelKey: 'k' })],
  ['a coast', (a, target) => a.decay({ target, velocity: 500, cancelKey: 'k' })],
];

describe('a target tween with no from whose interpolator factory throws', () => {
  it.each(PRIOR)('leaves %s under its key running as it was', (_, start) => {
    const { animator, tick } = hosted();
    const twin = hosted();
    const target = number();
    const other = number();
    const prior = start(animator, target);
    start(twin.animator, other);
    for (const h of [tick, twin.tick]) { h(0); h(30); }
    const heard: string[] = [];
    animator.watch((e) => heard.push(e.type));
    expect(() => animator.tween({
      target, to: 50, ms: 100, cancelKey: 'k', interpolator: () => { throw new Error('no path'); },
    })).toThrow('no path');
    expect(animator.live().map((a) => a.id)).toEqual([prior.id]);
    expect(heard).toEqual([]);
    for (const t of [31, 60, 90]) {
      tick(t);
      twin.tick(t);
      expect(target.read()).toBeCloseTo(other.read(), 9);
    }
  });

  it('leaves what holds its key on another target running', () => {
    const { animator, tick } = hosted();
    const elsewhere = animator.tween({ target: number(), to: 100, ms: 100, cancelKey: 'k' });
    tick(0);
    expect(() => animator.tween({
      target: number(), to: 50, ms: 100, cancelKey: 'k', interpolator: () => { throw new Error('no path'); },
    })).toThrow('no path');
    expect(animator.live().map((a) => a.id)).toEqual([elsewhere.id]);
  });

  it('does as much where the first value its path gives is refused', () => {
    const { animator, tick } = hosted();
    const target = number();
    const prior = animator.tween({ target, to: 100, ms: 100, cancelKey: 'k' });
    tick(0);
    expect(() => animator.tween({ target, to: 50, ms: 100, cancelKey: 'k', interpolator: () => () => NaN })).toThrow('interpolator');
    expect(animator.live().map((a) => a.id)).toEqual([prior.id]);
  });
});

describe("the from a target tween's interpolator factory is handed", () => {
  it.each(PRIOR)('is where interrupting %s leaves the target, asked for once', (_, start) => {
    const { animator, tick } = hosted();
    const target = number();
    start(animator, target);
    // Adds to the target and keeps running, so it is no part of where the tween starts.
    animator.tween({ target, from: 7, to: 0, ms: 1000, easing: linear });
    tick(0);
    tick(30);
    const shown = target.read();
    const rest = 7 * 0.97;
    const froms: number[] = [];
    animator.tween({ target, to: 50, ms: 100, easing: linear, cancelKey: 'k', interpolator: (from, to) => { froms.push(from); return line(from, to); } });
    expect(froms).toHaveLength(1);
    expect(target.read()).toBeCloseTo(shown, 6);
    expect(froms[0]).toBeCloseTo(shown - rest, 6);
  });

  it.each([false, true])('uses the overwritten value once with a hold present: %s', (held) => {
    const { animator, tick } = hosted();
    let value = 0;
    let overwritten = false;
    const target = createTarget({
      get: () => value, set: (v: number) => { value = v; }, overwritten: () => overwritten,
    });
    if (held) animator.hold({ target, value: 25, weight: 0.5 });
    animator.tween({ target, to: 100, ms: 100, easing: linear, cancelKey: 'k' });
    tick(0);
    tick(50);
    value = 200;
    overwritten = true;
    const factory = vi.fn(line);
    animator.tween({ target, to: 300, ms: 100, cancelKey: 'k', interpolator: factory });
    expect(factory.mock.calls).toEqual([[200, 300]]);
  });

  it('is the value a setter that rounds was left with', () => {
    const { animator, tick } = hosted();
    let value = 0;
    const target = createTarget({ get: () => value, set: (v: number) => { value = Math.round(v); } });
    animator.tween({ target, to: 100, ms: 90, easing: linear, cancelKey: 'k' });
    tick(0);
    tick(20);
    const froms: number[] = [];
    animator.tween({ target, to: 50, ms: 100, cancelKey: 'k', interpolator: (from, to) => { froms.push(from); return line(from, to); } });
    expect(froms.at(-1)).toBe(22);
    expect(target.read()).toBe(22);
  });

  it('counts a rotation stopped partway as the rotation shown', () => {
    const { animator, tick } = hosted();
    let value = [0, 0, 0, 1];
    const target = createTarget<number[]>({
      get: () => value, set: (v) => { value = v; },
      axes: { count: 4, to: (v) => [...v], from: (a) => Array.from(a), rotations: [0] },
    });
    animator.tween({ target, to: [0, 0, 1, 0], ms: 100, easing: linear, cancelKey: 'k' });
    tick(0);
    tick(50);
    const shown = target.read();
    const factory = vi.fn((from: number[]) => () => from);
    animator.tween({ target, to: [0, 1, 0, 0], ms: 100, cancelKey: 'k', interpolator: factory });
    expect(factory).toHaveBeenCalledTimes(1);
    factory.mock.calls[0]![0].forEach((x, i) => expect(x).toBeCloseTo(shown[i]!, 9));
  });
});
