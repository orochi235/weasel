import { describe, expect, it } from 'vitest';
import { arrowMove, canSpin, clampToBounds, snapToStep, spinKey } from './spin';

describe('snapToStep', () => {
  it('lands on the step grid without float dust', () => {
    expect(snapToStep(0.3, 0.1)).toBe(0.3);
    expect(snapToStep(0.29, 0.1)).toBe(0.3);
    expect(snapToStep(1.15, 0.05, 0.1)).toBe(1.15);
  });

  it('counts steps from the origin', () => {
    expect(snapToStep(7, 5, 1)).toBe(6);
    expect(snapToStep(0.44, 0.25, 0.1)).toBe(0.35);
  });

  it('keeps every place a step written in e-notation carries', () => {
    expect(snapToStep(4.6e-7, 1.5e-7)).toBe(4.5e-7);
  });

  it('rounds a decimal half up a step, as it reads, where binary division lands just short of it', () => {
    expect(0.35 / 0.1).toBeLessThan(3.5);
    expect(snapToStep(0.35, 0.1)).toBe(0.4);
    expect(snapToStep(0.15, 0.1)).toBe(0.2);
    expect(snapToStep(1.25, 0.1)).toBe(1.3);
    expect(snapToStep(0.075, 0.05)).toBe(0.1);
    expect(snapToStep(2.5, 1)).toBe(3);
    expect(snapToStep(0.45, 0.1, 0.05)).toBe(0.45);
    expect(snapToStep(0.5, 0.1, 0.05)).toBe(0.55);
  });

  it('rounds a half away from the origin on either side, so a move and its reverse snap alike', () => {
    expect(snapToStep(-0.35, 0.1)).toBe(-0.4);
    expect(snapToStep(-2.5, 1)).toBe(-3);
    expect(snapToStep(-0.05, 0.1)).toBe(-0.1);
  });

  it('snaps a value carrying more places than it can scale exactly', () => {
    expect(snapToStep(0.1 + 0.2, 0.1)).toBe(0.3);
    expect(snapToStep(1 / 3, 0.25)).toBe(0.25);
  });

  it('keeps a step finer than twenty places, which it cannot write to fixed places', () => {
    expect(snapToStep(1e-21, 1e-21)).toBe(1e-21);
    expect(snapToStep(3.2e-21, 1e-21)).toBeCloseTo(3e-21, 30);
    expect(snapToStep(3.2e-21, 1e-21)).toBeGreaterThan(0);
  });

  it('keeps a finite value finite where counting its steps would overflow', () => {
    expect(snapToStep(1e308, 0.1)).toBe(1e308);
    expect(snapToStep(-1e308, 0.1, 1e308)).toBe(-1e308);
  });

  it('rounds the right way where scaling to the origin\'s places passes a double\'s whole numbers', () => {
    expect(snapToStep(10.5, 1, 1e-15)).toBeCloseTo(10, 12);
  });

  it('leaves a value alone when there is no step', () => {
    expect(snapToStep(0.123, 0)).toBe(0.123);
  });
});

describe('an endless end', () => {
  const bounds = { step: 1, min: 0, max: 10, endless: 'max' as const };

  it('keeps the infinity it stands for, and clamps the other', () => {
    expect(clampToBounds(Infinity, bounds)).toBe(Infinity);
    expect(clampToBounds(-Infinity, bounds)).toBe(0);
    expect(clampToBounds(40, bounds)).toBe(10);
  });

  it('is one step past its bound, so stepping reaches infinity and comes back', () => {
    expect(spinKey('ArrowUp', 10, bounds)).toBe(Infinity);
    expect(spinKey('ArrowUp', 9, bounds)).toBe(10);
    expect(spinKey('ArrowDown', Infinity, bounds)).toBe(10);
    expect(spinKey('End', 3, bounds)).toBe(Infinity);
    expect(spinKey('Home', 3, bounds)).toBe(0);
    expect(spinKey('ArrowUp', 10, { ...bounds, endless: undefined })).toBe(10);
  });

  it('lands a coarse step on the bound before it reaches infinity, as a slider thumb does', () => {
    expect(spinKey('PageUp', 5, bounds)).toBe(10);
    expect(spinKey('PageUp', 10, bounds)).toBe(Infinity);
    const both = { ...bounds, endless: 'both' as const };
    expect(spinKey('PageDown', 5, both)).toBe(0);
    expect(spinKey('PageDown', 0, both)).toBe(-Infinity);
  });
});

describe('canSpin', () => {
  it('is false at the bound a key heads for, and for a key that does not spin', () => {
    const b = { step: 1, min: 0, max: 3 };
    expect(canSpin('ArrowUp', 2, b)).toBe(true);
    expect(canSpin('ArrowUp', 3, b)).toBe(false);
    expect(canSpin('ArrowDown', 3, b)).toBe(true);
    expect(canSpin('ArrowDown', 0, b)).toBe(false);
    expect(canSpin('a', 1, b)).toBe(false);
  });

  it('steps past an endless bound to infinity, and no further', () => {
    const b = { step: 1, min: 0, max: 3, endless: 'max' as const };
    expect(canSpin('ArrowUp', 3, b)).toBe(true);
    expect(canSpin('ArrowUp', Infinity, b)).toBe(false);
  });

  it('brings a value already past an endless bound back to the bound, as without endless', () => {
    const up = { step: 1, max: 100, endless: 'max' as const };
    expect(spinKey('ArrowDown', 1000, up)).toBe(100);
    expect(spinKey('ArrowDown', 1000, { ...up, endless: undefined })).toBe(100);
    expect(spinKey('PageDown', 1000, up)).toBe(100);
    expect(spinKey('End', 1000, up)).toBe(Infinity);
    const down = { step: 1, min: -100, endless: 'min' as const };
    expect(spinKey('ArrowUp', -1000, down)).toBe(-100);
    expect(spinKey('Home', -1000, down)).toBe(-Infinity);
  });

  it('brings a value less than a step past a bound back to the bound first, endless or not', () => {
    const up = { step: 1, max: 10, endless: 'max' as const };
    expect(spinKey('ArrowDown', 10.5, up)).toBe(10);
    expect(spinKey('ArrowDown', 10.5, { ...up, endless: undefined })).toBe(10);
    expect(spinKey('PageDown', 10.5, up)).toBe(10);
    expect(spinKey('ArrowUp', 10.5, up)).toBe(10);
    expect(spinKey('Home', 10.5, { ...up, min: 0 })).toBe(0);
    const down = { step: 1, min: -10, endless: 'min' as const };
    expect(spinKey('ArrowUp', -10.5, down)).toBe(-10);
    expect(spinKey('ArrowUp', -10.5, { ...down, endless: undefined })).toBe(-10);
    expect(spinKey('End', -10.5, { ...down, max: 0 })).toBe(0);
  });
});

describe('arrowMove', () => {
  it('moves on a plane in screen axes, ten steps with shift', () => {
    expect(arrowMove('ArrowUp', false)).toEqual({ dx: 0, dy: -1 });
    expect(arrowMove('ArrowDown', false)).toEqual({ dx: 0, dy: 1 });
    expect(arrowMove('ArrowRight', true)).toEqual({ dx: 10, dy: 0 });
    expect(arrowMove('ArrowLeft', true)).toEqual({ dx: -10, dy: 0 });
    expect(arrowMove('End', false)).toBeNull();
  });
});

describe('a range open at the origin', () => {
  it('snaps from 0 when the origin is an infinite bound', () => {
    expect(snapToStep(3.2, 1, -Infinity)).toBe(3);
    expect(snapToStep(0.26, 0.25, Infinity)).toBe(0.25);
  });
});

describe('spinKey on a step finer than twenty places', () => {
  it('adds the step rather than rounding the sum to 0', () => {
    expect(spinKey('ArrowUp', 1e-21, { step: 1e-21 })).toBe(2e-21);
  });

  it('puts an endless stop a step past the end, not on it', () => {
    expect(spinKey('ArrowUp', 0, { step: 1e-21, max: 0, endless: 'max' })).toBe(Infinity);
  });
});

describe('spinKey from a value carrying binary noise', () => {
  it('lands on the places the value is written with, not its noise', () => {
    expect(spinKey('ArrowUp', 0.1 + 0.2, { step: 0.1 })).toBe(0.4);
    expect(spinKey('ArrowDown', 0.1 + 0.2, { step: 0.1 })).toBe(0.2);
    expect(spinKey('ArrowUp', 0.25, { step: 0.1 })).toBe(0.35);
  });
});

it('steps inward from an endless stop when its bound is open', () => {
  for (const max of [undefined, Infinity]) {
    const bounds = { step: 1, min: 3, max, endless: 'max' as const };
    expect(spinKey('End', 4, bounds)).toBe(Infinity);
    expect(spinKey('ArrowDown', Infinity, bounds)).toBe(3);
    expect(spinKey('PageDown', Infinity, bounds)).toBe(3);
  }
  const lower = { step: 1, max: -3, endless: 'min' as const };
  expect(spinKey('Home', -4, lower)).toBe(-Infinity);
  expect(spinKey('ArrowUp', -Infinity, lower)).toBe(-3);
  expect(spinKey('PageUp', -Infinity, lower)).toBe(-3);
  const both = { step: 1, endless: 'both' as const };
  expect(spinKey('PageDown', Infinity, both)).toBe(0);
  expect(spinKey('PageUp', -Infinity, both)).toBe(0);
});

describe('Home and End with a bound written as an infinity', () => {
  it('read it as an open end unless that end is endless', () => {
    expect(spinKey('Home', 5, { step: 1, min: -Infinity, max: 10 })).toBeNull();
    expect(spinKey('End', 5, { step: 1, max: Infinity })).toBeNull();
    expect(canSpin('Home', 5, { step: 1, min: -Infinity, max: 10 })).toBe(false);
    expect(spinKey('Home', 5, { step: 1, min: -Infinity, max: 10, endless: 'max' })).toBeNull();
    expect(spinKey('End', 5, { step: 1, min: -Infinity, max: 10, endless: 'max' })).toBe(Infinity);
    expect(spinKey('Home', 5, { step: 1, min: -Infinity, endless: 'min' })).toBe(-Infinity);
  });
});
