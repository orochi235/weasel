import * as fc from 'fast-check';
import { expect, it, vi } from 'vitest';
import { createTarget, stateOf, type TargetAxes } from '../target';
import { clocked } from '../pbt.fixture';
import { scaleOffsetBy, scaleVelocityBy } from './offsetMath';

const rotation: TargetAxes<number[]> = { count: 4, rotations: [0], to: (v) => v.slice(), from: (v) => Array.from(v) };
const identity = [0, 0, 0, 1];
const d = Math.SQRT1_2;
const xTurn = [d, 0, 0, d];
const yTurn = [0, d, 0, d];
function box<T>(value: T, write = (v: T) => v, axes?: TargetAxes<T>) {
  return createTarget({ get: () => value, set: (v) => { value = write(v); }, axes });
}

it('reports the stored tween destination on the final tick', () => {
  const h = clocked();
  const onTick = vi.fn();
  h.animator.tween({ target: box(0, Math.round), to: 10.4, ms: 100, onTick });
  h.at(100);
  expect(onTick).toHaveBeenLastCalledWith(10);
});

it('scales rotation tangents by the derivative of the scaled orientation', async () => {
  const eps = 1e-6;
  const check = (q: number[], tangent: number[], w: number): void => {
    const dot = q.reduce((sum, v, i) => sum + v * tangent[i]!, 0);
    const v = tangent.map((t, i) => t - dot * q[i]!);
    const next = q.map((x, i) => x + eps * v[i]!);
    const ws = [w, w, w, w];
    const a = scaleOffsetBy(rotation, q, ws);
    const b = scaleOffsetBy(rotation, next, ws);
    scaleVelocityBy(rotation, q, v, ws).forEach((x, i) => {
      expect(x).toBeCloseTo((b[i]! - a[i]!) / eps, 5);
    });
  };
  for (const q of [identity, xTurn, yTurn.map((v) => -v)]) {
    for (const w of [-0.5, 0, 0.5, 1, 2]) check(q, [0.1, 0.2, 0.3, 0.4], w);
  }
  const axis = fc.double({ min: -1, max: 1, noNaN: true });
  const vector = fc.array(axis, { minLength: 4, maxLength: 4 });
  await fc.assert(fc.property(vector, vector, axis, (q, tangent, w) => {
    const length = Math.hypot(...q);
    fc.pre(length > 1e-3 && Math.abs(q[3]!) > 1e-4);
    check(q.map((x) => x / length), tangent, w);
  }), { seed: 48, numRuns: 50 });
});

it.each([0, 0.009])('settles a lightly damped rotation coast by reach at speed %s', (speed) => {
  const h = clocked();
  h.animator.physics({ target: box(identity, undefined, rotation), to: null, velocity: [speed, 0, 0, 0], damping: 0.1 });
  h.at(0);
  expect(h.animator.isActive()).toBe(speed !== 0);
});

it.each([false, true])('uses target coordinates for quaternion velocity (steered: %s)', (steered) => {
  const h = clocked();
  const target = box(xTurn, undefined, rotation);
  const v = [0, d, -d, 0];
  const coast = h.animator.physics({ target, to: null, velocity: steered ? [d, 0, 0, -d] : v });
  if (steered) {
    h.at(0);
    coast.setVelocity(v);
    h.at(0);
  }
  h.at(0.01);
  expect(target.read()[1]! * 1e5).toBeCloseTo(d, 3);
  expect(target.read()[2]! * 1e5).toBeCloseTo(-d, 3);
});

it.each([false, true])('composes a tween and spring in start order (spring first: %s)', (springFirst) => {
  const h = clocked();
  const target = box(identity, undefined, rotation);
  const spring = () => h.animator.spring({ target, to: yTurn });
  const tween = () => h.animator.tween({ target, to: xTurn, ms: 100 });
  if (springFirst) { spring(); tween(); } else { tween(); spring(); }
  h.at(0);
  target.read().forEach((x, i) => expect(x).toBeCloseTo(identity[i]!, 8));
});

it.each([false, true])('gives a solo spring voice the whole threshold (explicit start: %s)', (explicit) => {
  const h = clocked();
  const target = box(0);
  h.animator.spring({ target, ...(explicit ? { from: 0.075 } : {}), to: explicit ? 0 : 0.075, restThreshold: 0.1 });
  h.at(0);
  expect(h.animator.isActive()).toBe(false);
});

it('lands a callback coast even if its tick reasserts its destination', () => {
  const h = clocked();
  const coast = h.animator.physics({ from: 0, to: null, velocity: 50, onTick: () => coast.setTarget(null) });
  h.at(0);
  h.at(5000);
  expect(h.animator.isActive()).toBe(false);
});

it.each([false, true])('lands after rejecting a steer in its last tick (target: %s)', (withTarget) => {
  const h = clocked();
  const onTick = (v: number[]) => { if (v[0] === 10) expect(() => spring.setTarget([1])).toThrow(); };
  const spring = withTarget
    ? h.animator.physics({ target: box([0, 0]), to: [10, 0], onTick })
    : h.animator.physics({ from: [0, 0], to: [10, 0], onTick });
  h.at(0);
  h.at(5000);
  expect(h.animator.isActive()).toBe(false);
});

it.each([false, true])('plays a steer accepted on the reverse endpoint (target: %s)', (withTarget) => {
  const h = clocked();
  let reverse = false;
  const onTick = () => {
    if (!reverse) return;
    reverse = false;
    spring.setTarget(20);
    spring.setTimeScale(1);
  };
  const spring = withTarget
    ? h.animator.physics({ target: box(0), to: 10, onTick })
    : h.animator.physics({ from: 0, to: 10, onTick });
  h.at(50);
  spring.setTimeScale(-1);
  reverse = true;
  h.at(100);
  expect(h.animator.isActive()).toBe(true);
  h.at(3000);
  expect(h.animator.isActive()).toBe(false);
});

it.each(['spring', 'tween'] as const)('releases a failed %s after destination readback throws', (kind) => {
  const h = clocked();
  let value = 0;
  const target = createTarget({
    get: () => { if (value === 10) throw new Error('readback'); return value; },
    set: (v: number) => { value = v; },
  });
  expect(() => h.animator[kind]({ target, to: 10, ms: 100 })).toThrow('readback');
  expect(value).toBe(0);
  expect(() => clocked().animator.tween({ target, to: 20, ms: 100 })).not.toThrow();
});

it('rolls back a tween when its initial easing sample throws', () => {
  const h = clocked();
  const target = box(0);
  expect(() => h.animator.tween({ target, from: 5, to: 10, ms: 100, easing: () => { throw new Error('ease'); } })).toThrow('ease');
  expect(target.read()).toBe(0);
  expect(stateOf(target).behind).toHaveLength(0);
  expect(() => clocked().animator.tween({ target, to: 20, ms: 100 })).not.toThrow();
});

it('carries the rounding residual when a spring starts coasting', () => {
  const h = clocked();
  const target = box(0, Math.round);
  const spring = h.animator.physics({ target, to: 10 });
  h.at(63);
  const before = target.read();
  spring.setTarget(null);
  expect(target.read()).toBeCloseTo(before, 8);
});

it('cancels at the displayed value from inside a retarget setter', () => {
  const h = clocked();
  let value = 0;
  let afterSet: (v: number) => void = () => {};
  const target = createTarget({ get: () => value, set: (v: number) => { value = v; afterSet(v); } });
  const spring = h.animator.physics({ target, to: 100 });
  h.at(60);
  const before = target.read();
  afterSet = (v) => { if (v === 200) spring.cancel(); };
  spring.setTarget(200);
  expect(target.read()).toBeCloseTo(before, 8);
});

it.each([false, true])('preserves a spring when a retarget setter throws (stored: %s)', (writes) => {
  const h = clocked();
  let value = 0;
  const target = createTarget({
    get: () => value,
    set: (v: number) => {
      if (v === 200) {
        if (writes) value = 199;
        throw new Error('subscriber');
      }
      value = v;
    },
  });
  const spring = h.animator.physics({ target, to: 100 });
  h.at(60);
  const before = target.read();
  expect(() => spring.setTarget(200)).toThrow('subscriber');
  expect(target.read()).toBeCloseTo(before, 8);
  h.at(3000);
  expect(target.read()).toBe(writes ? 199 : 100);
});
