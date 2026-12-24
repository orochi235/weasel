import { describe, expect, it } from 'vitest';
import { createTarget } from '../target';
import { checkTargetSpring, checkTargetTween } from './checks';

const target = () => {
  let v = { x: 0, y: 0 };
  return createTarget<{ x: number; y: number }>({
    axes: { count: 2, to: (p) => [p.x, p.y], from: (a) => ({ x: a[0]!, y: a[1]! }) },
    get: () => v,
    set: (next) => { v = next; },
  });
};

describe('checkTargetTween and checkTargetSpring', () => {
  it('pass what the animator would start', () => {
    expect(() => checkTargetTween(target(), { to: { x: 1, y: 2 }, ms: 100 })).not.toThrow();
    expect(() => checkTargetSpring(target(), { to: { x: 1, y: 2 }, preset: 'gentle' })).not.toThrow();
  });

  it('refuse what the animator would refuse', () => {
    expect(() => checkTargetTween(target(), { to: { x: 1, y: 2 }, ms: Number.NaN })).toThrow(RangeError);
    expect(() => checkTargetTween(target(), { to: { x: Number.NaN, y: 2 }, ms: 100 })).toThrow(/shape/);
    expect(() => checkTargetTween(target(), { to: { x: 1, y: 2 }, from: { x: Infinity, y: 0 }, ms: 100 })).toThrow(/from/);
    expect(() => checkTargetSpring(target(), { to: { x: 1, y: 2 }, mass: -1 })).toThrow(/mass/);
    expect(() => checkTargetSpring(target(), { to: { x: 1, y: 2 }, stiffness: 0 })).toThrow(/stiffness/);
    for (const c of [{ stiffness: Infinity }, { damping: Infinity }, { mass: Infinity }]) {
      expect(() => checkTargetSpring(target(), { to: { x: 1, y: 2 }, ...c })).toThrow(/finite/);
    }
  });

  it('refuse an easing or a path the tween would, and start neither', () => {
    const o = { to: { x: 1, y: 2 }, ms: 100 };
    expect(() => checkTargetTween(target(), { ...o, easing: 'nope' as never })).toThrow();
    expect(() => checkTargetTween(target(), { ...o, interpolate: () => { throw new Error('path'); } })).toThrow('path');
    expect(() => checkTargetTween(target(), { ...o, interpolator: () => () => ({ x: Number.NaN, y: 0 }) })).toThrow(/shape/);
    expect(() => checkTargetTween(target(), { ...o, easing: 'easeOutQuad', interpolate: (_a, b) => b })).not.toThrow();
  });
});
