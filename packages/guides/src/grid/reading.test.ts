import { describe, expect, it } from 'vitest';
import { IMPERIAL_INCHES, METRIC_MM, type UnitSystem } from '@weasel-js/quantity';
import { containerLines, gridLines } from './reading';

// A unit putting its zero 5 base units out: a length in it is 10 per unit either way.
const SHIFTED: UnitSystem = { base: 'b', units: { b: 1, u: { factor: 10, offset: 5 } } };

describe('gridLines', () => {
  it('reads a tagged length without its unit\'s offset, with scopes or without', () => {
    const spacing = { x: { pitch: { value: 1, unit: 'u' }, offset: { value: 2, unit: 'u' }, to: { value: 3, unit: 'u' } } };
    const unscoped = gridLines(spacing, SHIFTED, undefined);
    const scoped = gridLines(spacing, undefined, { root: { system: SHIFTED } });
    expect(unscoped.x).toEqual({ pitch: 10, offset: 20, from: -Infinity, to: 30 });
    expect(unscoped).toEqual(scoped);
  });

  it('scales a spacing written inside a scope out with no scope\'s offset', () => {
    const root = { system: SHIFTED };
    const inner = { system: SHIFTED, scale: { factor: 2, offset: 100 } };
    expect(gridLines({ x: { pitch: 5 } }, undefined, { root }, [root, inner]).x).toMatchObject({ pitch: 10 });
  });

  it('reads explicit positions without the offset too', () => {
    expect(gridLines({ x: { at: [{ value: 1, unit: 'u' }] } }, SHIFTED, undefined).x).toEqual({ at: [10] });
  });
});

describe('an empty scope chain', () => {
  it('reads as the root alone', () => {
    const scopes = { root: { system: IMPERIAL_INCHES } };
    const spacing = { value: 1, unit: 'ft' };
    expect(gridLines(spacing, undefined, scopes, [])).toEqual(gridLines(spacing, undefined, scopes));
    expect(containerLines(undefined, spacing, undefined, scopes, [])).toEqual(gridLines(spacing, undefined, scopes));
  });
});

describe('containerLines', () => {
  const root = { system: IMPERIAL_INCHES };
  const mm = { system: METRIC_MM, scale: 1 / 25.4 };

  it('reads the grid\'s spacing in the scope that names its unit, inside a container whose system does not', () => {
    expect(containerLines(undefined, { value: 1, unit: 'in' }, undefined, { root }, [root, mm])?.x).toMatchObject({ pitch: 1 });
  });

  it('reads a bare spacing in the container\'s own units', () => {
    const lines = containerLines(undefined, 10, undefined, { root }, [root, mm]);
    expect((lines?.x as { pitch: number } | undefined)?.pitch).toBeCloseTo(10 / 25.4);
  });

  it('still refuses a container\'s own grid in a unit its system does not name', () => {
    expect(() => containerLines({ value: 1, unit: 'in' }, 10, undefined, { root }, [root, mm])).toThrow(/unknown unit 'in'/);
  });
});
