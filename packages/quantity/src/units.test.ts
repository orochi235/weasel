import { describe, expect, it } from 'vitest';
import { unit } from './kinds/measure';
import { tag } from './quantity';
import { qty } from './view';
import { parseNumber } from './localized';
import { resolveUnitExpr } from './unitExpr';
import {
  resolveUnit,
  ANGLE_RADIANS,
  formatAxes,
  formatUnit,
  IMPERIAL_INCHES,
  METRIC_MM,
  PIXELS,
  resolveAxes,
  unitScale,
  type UnitSystem,
} from './units';

describe('resolveUnit', () => {
  it('returns bare numbers unchanged', () => {
    expect(resolveUnit(42, IMPERIAL_INCHES)).toBe(42);
    expect(resolveUnit(0, IMPERIAL_INCHES)).toBe(0);
    expect(resolveUnit(-3.5, IMPERIAL_INCHES)).toBe(-3.5);
  });

  it('does not require a unit system for bare numbers', () => {
    expect(resolveUnit(7)).toBe(7);
  });

  it('resolves tagged values using unit system factors', () => {
    expect(resolveUnit({ value: 3, unit: 'ft' }, IMPERIAL_INCHES)).toBe(36);
    expect(resolveUnit({ value: 1, unit: 'yd' }, IMPERIAL_INCHES)).toBe(36);
    expect(resolveUnit({ value: 1, unit: 'mi' }, IMPERIAL_INCHES)).toBe(63360);
    expect(resolveUnit({ value: 2, unit: 'cm' }, METRIC_MM)).toBe(20);
    expect(resolveUnit({ value: 1.5, unit: 'm' }, METRIC_MM)).toBe(1500);
  });

  it('throws with a helpful message when the tag unit is not in the system', () => {
    expect(() => resolveUnit({ value: 3, unit: 'unknown' }, IMPERIAL_INCHES)).toThrow(
      /unknown unit 'unknown'/,
    );
    expect(() => resolveUnit({ value: 3, unit: 'unknown' }, IMPERIAL_INCHES)).toThrow(
      /known units: in, ft, yd, mi/,
    );
  });

  it('throws when a tagged value is given without a unit system', () => {
    expect(() => resolveUnit({ value: 3, unit: 'ft' })).toThrow(/requires a UnitSystem/);
  });
});

describe('formatUnit', () => {
  it('formats whole-unit base values with the suffix by default', () => {
    expect(formatUnit(36, 'ft', IMPERIAL_INCHES)).toBe('3ft');
    expect(formatUnit(63360, 'mi', IMPERIAL_INCHES)).toBe('1mi');
    expect(formatUnit(1000, 'm', METRIC_MM)).toBe('1m');
    expect(formatUnit(5, 'px', PIXELS)).toBe('5px');
  });

  it('trims trailing zeros and dangling decimal points', () => {
    expect(formatUnit(36, 'in', IMPERIAL_INCHES)).toBe('36in');
    expect(formatUnit(0.5, 'in', IMPERIAL_INCHES, { places: 1 })).toBe('0.5in');
    expect(formatUnit(0.5, 'in', IMPERIAL_INCHES)).toBe('0.5in');
  });

  it('omits suffix when suffix:false', () => {
    expect(formatUnit(36, 'ft', IMPERIAL_INCHES, { suffix: false })).toBe('3');
  });

  it('rounds to the places given', () => {
    expect(formatUnit(13, 'ft', IMPERIAL_INCHES, { places: 3 })).toBe('1.083ft');
    expect(formatUnit(13, 'ft', IMPERIAL_INCHES, { places: 0 })).toBe('1ft');
  });

  it('keeps trailing zeros to its places when padding', () => {
    expect(formatUnit(1.5, 'in', IMPERIAL_INCHES, { places: 2, pad: true })).toBe('1.50in');
    expect(formatUnit(36, 'ft', IMPERIAL_INCHES, { places: 1, pad: true })).toBe('3.0ft');
    expect(formatUnit(-0.001, 'in', IMPERIAL_INCHES, { places: 2, pad: true })).toBe('0.00in');
    expect(formatUnit(2, 'in', IMPERIAL_INCHES, { places: 0, pad: true })).toBe('2in');
  });

  it('throws when displayUnit is not in the system', () => {
    expect(() => formatUnit(100, 'unknown', IMPERIAL_INCHES)).toThrow(/unknown unit 'unknown'/);
  });

  it('keeps the zeros of an exponent when trimming a large value', () => {
    expect(formatUnit(1.5e30, 'mm', METRIC_MM)).toBe('1.5e+30mm');
    expect(formatUnit(1e21, 'mm', METRIC_MM)).toBe('1e+21mm');
  });
});

describe('pre-built unit systems', () => {
  it('IMPERIAL_INCHES has correct factors', () => {
    expect(IMPERIAL_INCHES.base).toBe('in');
    expect(IMPERIAL_INCHES.units.in).toBe(1);
    expect(IMPERIAL_INCHES.units.ft).toBe(12);
    expect(IMPERIAL_INCHES.units.yd).toBe(36);
    expect(IMPERIAL_INCHES.units.mi).toBe(63360);
  });

  it('METRIC_MM has correct factors', () => {
    expect(METRIC_MM.base).toBe('mm');
    expect(METRIC_MM.units.mm).toBe(1);
    expect(METRIC_MM.units.cm).toBe(10);
    expect(METRIC_MM.units.m).toBe(1000);
    expect(METRIC_MM.units.km).toBe(1_000_000);
  });

  it('PIXELS has only px=1', () => {
    expect(PIXELS.base).toBe('px');
    expect(PIXELS.units.px).toBe(1);
    expect(Object.keys(PIXELS.units)).toEqual(['px']);
  });
});

describe('ANGLE_RADIANS', () => {
  it('converts degrees and turns to radians', () => {
    expect(resolveUnit({ value: 180, unit: 'deg' }, ANGLE_RADIANS)).toBeCloseTo(Math.PI);
    expect(resolveUnit({ value: 0.5, unit: 'turn' }, ANGLE_RADIANS)).toBeCloseTo(Math.PI);
    expect(ANGLE_RADIANS.base).toBe('rad');
  });
});

describe('affine units', () => {
  // Temperature is the reason an entry cannot be a bare factor: °C and K share
  // a degree size and disagree about where zero sits.
  const TEMPERATURE_K: UnitSystem = {
    base: 'K',
    units: { K: 1, degC: { factor: 1, offset: 273.15 }, degF: { factor: 5 / 9, offset: 255.372_222_222 } },
  };

  it('resolves a tagged value through an offset', () => {
    expect(resolveUnit({ value: 0, unit: 'degC' }, TEMPERATURE_K)).toBeCloseTo(273.15, 6);
    expect(resolveUnit({ value: 100, unit: 'degC' }, TEMPERATURE_K)).toBeCloseTo(373.15, 6);
  });

  it('formats a base value back through an offset', () => {
    expect(formatUnit(373.15, 'degC', TEMPERATURE_K, { suffix: false })).toBe('100');
    expect(formatUnit(273.15, 'degF', TEMPERATURE_K, { places: 0, suffix: false })).toBe('32');
  });

  it('reads a bare number entry as a factor with no offset', () => {
    expect(unitScale(METRIC_MM, 'cm')).toEqual({ factor: 10, offset: 0 });
    expect(unitScale(TEMPERATURE_K, 'degC')).toEqual({ factor: 1, offset: 273.15 });
  });

  it('throws on a unit the system does not carry', () => {
    expect(() => unitScale(METRIC_MM, 'mi')).toThrow(/unknown unit 'mi'/);
  });

  it('throws on a unit named for an Object.prototype member', () => {
    expect(() => unitScale(METRIC_MM, 'toString')).toThrow(/unknown unit 'toString'/);
    expect(() => resolveUnit({ value: 1, unit: 'constructor' }, METRIC_MM)).toThrow(/unknown unit/);
  });
});

const SECONDS: UnitSystem = { base: 'ms', units: { ms: 1, s: 1000 } };
const VOLTS: UnitSystem = { base: 'V', units: { V: 1, mV: 0.001 } };

describe('resolveAxes', () => {
  it('gives one value to both axes', () => {
    expect(resolveAxes(5)).toEqual({ x: 5, y: 5 });
    expect(resolveAxes({ value: 1, unit: 'ft' }, IMPERIAL_INCHES)).toEqual({ x: 12, y: 12 });
  });

  it('resolves each axis against its own unit system', () => {
    const units = { x: SECONDS, y: VOLTS };
    expect(resolveAxes({ x: { value: 2, unit: 's' }, y: { value: 500, unit: 'mV' } }, units)).toEqual({
      x: 2000,
      y: 0.5,
    });
  });

  it('resolves a per-axis value against one shared system', () => {
    expect(resolveAxes({ x: { value: 1, unit: 'ft' }, y: 3 }, IMPERIAL_INCHES)).toEqual({ x: 12, y: 3 });
  });

  it('names the axis whose unit its system does not carry', () => {
    const units = { x: SECONDS, y: VOLTS };
    expect(() => resolveAxes({ x: 1, y: { value: 1, unit: 's' } }, units)).toThrow(/y axis.*unknown unit 's'/);
  });
});

describe('formatAxes', () => {
  it('formats each axis in its own display unit', () => {
    expect(formatAxes({ x: 2500, y: 0.25 }, { x: 's', y: 'mV' }, { x: SECONDS, y: VOLTS })).toEqual({
      x: '2.5s',
      y: '250mV',
    });
  });

  it('formats both axes in one unit of a shared system', () => {
    expect(formatAxes({ x: 36, y: 6 }, 'ft', IMPERIAL_INCHES)).toEqual({ x: '3ft', y: '0.5ft' });
  });
});

describe('a unit written in a spelling the catalog knows', () => {
  it('resolves, formats and converts as its unit does, on every path', () => {
    expect(unitScale(IMPERIAL_INCHES, '′')).toEqual({ factor: 12, offset: 0 });
    expect(resolveUnit({ value: 5, unit: '′' }, IMPERIAL_INCHES)).toBe(60);
    expect(formatUnit(60, '′', IMPERIAL_INCHES)).toBe('5′');
    expect(qty(tag(5, undefined, '″')).to('ft', IMPERIAL_INCHES).value).toBeCloseTo(5 / 12);
  });

  it('still throws for a unit the system carries under no spelling', () => {
    expect(() => unitScale(IMPERIAL_INCHES, 'mm')).toThrow("unknown unit 'mm'");
  });
});

describe('formatUnit rounding a decimal half', () => {
  it('rounds it away from zero as written, as the unit display kind does', () => {
    expect(formatUnit(1.005, 'mm', METRIC_MM)).toBe('1.01mm');
    expect(formatUnit(2.675, 'mm', METRIC_MM)).toBe('2.68mm');
    expect(formatUnit(-1.005, 'mm', METRIC_MM)).toBe('−1.01mm');
    expect(formatUnit(-1.005, 'mm', METRIC_MM)).toBe(qty({ value: -1.005, unit: 'mm' }, unit('mm')).text);
    expect(formatUnit(1.005, 'mm', METRIC_MM)).toBe(qty({ value: 1.005, unit: 'mm' }, unit('mm')).text);
  });
});

describe('formatUnit on a value or places it cannot write', () => {
  it('writes an infinity as its sign alone, with no unit', () => {
    expect(formatUnit(Infinity, 'in', IMPERIAL_INCHES)).toBe('∞');
    expect(formatUnit(-Infinity, 'ft', IMPERIAL_INCHES)).toBe('−∞');
    expect(formatUnit(-Infinity, 'ft', IMPERIAL_INCHES)).toBe(qty({ value: -Infinity, unit: 'ft' }, unit('ft')).text);
  });

  it('writes a large finite value at many places finite, rather than as Infinity', () => {
    expect(formatUnit(1e210, 'px', PIXELS, { places: 100 })).toBe('1e+210px');
    expect(formatUnit(12345678.125, 'px', PIXELS, { places: 10 })).toBe('12345678.125px');
  });

  it('refuses a fractional or negative places with its own message', () => {
    expect(() => formatUnit(1.234, 'in', IMPERIAL_INCHES, { places: 1.5 })).toThrow(/formatUnit: places must be a whole number/);
    expect(() => formatUnit(1.234, 'in', IMPERIAL_INCHES, { places: -1 })).toThrow(/formatUnit: places must be a whole number/);
  });
});

describe('a unit smaller than the base', () => {
  const CM: UnitSystem = { base: 'cm', units: { cm: 1, mm: 0.1 } };

  it('resolves a tagged value to the number the same text parses to', () => {
    expect(resolveUnit({ value: 12, unit: 'mm' }, CM)).toBe(1.2);
    expect(resolveUnitExpr('12mm', { unitSystem: CM })).toBe(1.2);
    expect(parseNumber('12mm', CM.units)).toBe(1.2);
  });
});
