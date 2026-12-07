import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';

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
