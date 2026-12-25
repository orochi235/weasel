import { describe, expect, it } from 'vitest';
import { ANGLE_RADIANS, decimal, METRIC_MM, type UnitSystem } from '@weasel-js/quantity';
import { prefDisplayBounds } from './index';
import type { PrefNumber } from './index';
import { isPrefLinearUnit, prefUnit, prefUnitAccepts, resolvePrefUnit, type PrefFunctionUnit, type PrefLinearUnit, type PrefNumberUnit } from './index';

/** Temperature is the smallest system whose units disagree about zero. */
const TEMPERATURE_K: UnitSystem = {
  base: 'K',
  units: { K: 1, degC: { factor: 1, offset: 273.15 } },
};

const throughJson = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe('resolvePrefUnit', () => {
  it('reads a linear unit as stored = display * scale + offset', () => {
    const cm = resolvePrefUnit({ scale: 10 });
    expect(cm.toDisplay(25)).toBe(2.5);
    expect(cm.fromDisplay(2.5)).toBe(25);
    const celsius = resolvePrefUnit({ scale: 1, offset: 273.15 });
    expect(celsius.toDisplay(273.15)).toBe(0);
    expect(celsius.fromDisplay(100)).toBeCloseTo(373.15, 9);
  });

  it('leaves a value as it is at a scale of 1', () => {
    const same = resolvePrefUnit({ scale: 1, suffix: 'px' });
    expect(same.toDisplay(12.345)).toBe(12.345);
    expect(same.fromDisplay(12.345)).toBe(12.345);
  });

  it('rounds what a linear unit shows to its places, and stores what is typed unrounded', () => {
    const deg = resolvePrefUnit({ scale: Math.PI / 180, places: 1 });
    expect(deg.toDisplay(Math.PI / 3)).toBe(60);
    expect(deg.toDisplay(0.001)).toBe(0.1);
    expect(deg.fromDisplay(90)).toBeCloseTo(Math.PI / 2, 12);
  });

  it('reads places past what a number can show as the most it can, rather than throwing', () => {
    const unit = resolvePrefUnit({ scale: 1, places: 101 });
    expect(unit.places).toBe(100);
    expect(unit.toDisplay(1.5)).toBe(1.5);
    expect(unit.format(1.5)).toBe(`1.5${'0'.repeat(99)}`);
    expect(resolvePrefUnit({ scale: 1, places: -1 }).toDisplay(1.5)).toBe(2);
  });

  it('rounds a negative half the way its format does, away from zero', () => {
    const unit = resolvePrefUnit({ scale: 1, places: 2 });
    expect(unit.format(-0.125)).toBe('\u22120.13');
    expect(unit.toDisplay(-0.125)).toBe(-0.13);
    expect(unit.toDisplay(-2.5 / 100)).toBe(Number(unit.format(-0.025).replace('\u2212', '-')));
  });

  it('stores a decimal typed at a decimal scale as the decimal it is, with no binary dust', () => {
    const percent = resolvePrefUnit({ scale: 0.01, places: 1, suffix: '%' });
    expect(33.3 * 0.01).not.toBe(0.333);
    expect(percent.fromDisplay(33.3)).toBe(0.333);
    expect(percent.fromDisplay(58.33)).toBe(0.5833);
    expect(percent.toDisplay(0.583)).toBe(58.3);
    expect(resolvePrefUnit({ scale: 0.1, offset: 0.2 }).fromDisplay(1)).toBe(0.3);
    expect(resolvePrefUnit({ scale: Math.PI / 180 }).fromDisplay(90)).toBe(90 * (Math.PI / 180));
  });

  it('stores the exact decimal where an offset cancels most of a large product', () => {
    const unit = resolvePrefUnit({ scale: 0.015625, offset: -15625000 });
    expect(unit.fromDisplay(1000000000.000001)).toBe(0.000000015625);
    expect(unit.fromDisplay(-2.5)).toBe(-15625000.0390625);
  });

  it('reads a scale written in exponent form as the short decimal it is', () => {
    const micro = resolvePrefUnit({ scale: 1e-7 });
    expect(33.3 * 1e-7).not.toBe(3.33e-6);
    expect(micro.fromDisplay(33.3)).toBe(3.33e-6);
    expect(micro.fromDisplay(0.7)).toBe(7e-8);
  });

  it('formats a linear unit to its places, two places without one, and ends it with the suffix', () => {
    expect(resolvePrefUnit({ scale: 10, suffix: 'cm' }).format(25)).toBe('2.5cm');
    expect(resolvePrefUnit({ scale: 3 }).format(1)).toBe('0.33');
    expect(resolvePrefUnit({ scale: Math.PI / 180, places: 1, suffix: '°' }).format(Math.PI)).toBe('180.0°');
  });

  it('pads to its places, so a column of values lines up', () => {
    const unit = resolvePrefUnit({ scale: 1, places: 2 });
    expect(unit.format(1.5)).toBe('1.50');
    expect(unit.format(2.214)).toBe('2.21');
    expect(unit.display).toEqual(decimal({ places: 2, grouping: false }));
    expect(resolvePrefUnit({ scale: 1 }).display).toBeUndefined();
  });

  it('carries the suffix and what is accepted through', () => {
    const unit: PrefLinearUnit = { scale: 10, suffix: 'cm', accepts: { mm: 0.1, in: 2.54 } };
    expect(resolvePrefUnit(unit)).toMatchObject({ suffix: 'cm', accepts: { mm: 0.1, in: 2.54 } });
  });

  it('hands back a unit of functions as it was given, with a format where it has none', () => {
    const remaining: PrefNumberUnit = { toDisplay: (v) => 100 - v, fromDisplay: (v) => 100 - v, suffix: '%' };
    const resolved = resolvePrefUnit(remaining);
    expect(resolved.toDisplay(30)).toBe(70);
    expect(resolved.fromDisplay(70)).toBe(30);
    expect(resolved.format(30)).toBe('70%');
    const own = (stored: number) => `${stored} left`;
    expect(resolvePrefUnit({ ...remaining, format: own }).format(3)).toBe('3 left');
  });

  it("calls an object literal's methods on the unit as declared, however they are called", () => {
    // The catalog shows `deg` as `°`, so only the unit as declared still says `deg`.
    const doubled: PrefFunctionUnit = {
      suffix: 'deg',
      toDisplay(this: PrefFunctionUnit, stored: number) { return this.suffix === 'deg' ? stored * 2 : Number.NaN; },
      fromDisplay(this: PrefFunctionUnit, shown: number) { return this.suffix === 'deg' ? shown / 2 : Number.NaN; },
    };
    const resolved = resolvePrefUnit(doubled);
    const { toDisplay, fromDisplay, format } = resolved;
    expect(resolved.suffix).toBe('°');
    expect(toDisplay(3)).toBe(6);
    expect(fromDisplay(6)).toBe(3);
    expect(resolved.toDisplay(3)).toBe(6);
    expect(format(3)).toBe('6°');
  });

  it('rounds a value and its text alike at a decimal tie', () => {
    const unit = resolvePrefUnit({ scale: 1, places: 2 });
    expect(unit.toDisplay(1.005)).toBe(1.01);
    expect(unit.format(1.005)).toBe('1.01');
    for (const stored of [1.005, 2.675, -1.005, 0.125, 1.0049]) expect(unit.toDisplay(stored)).toBe(Number(unit.format(stored).replace('\u2212', '-')));
  });

  it("keeps a unit class's methods, called on the instance", () => {
    class Remaining implements PrefFunctionUnit {
      suffix = '%';
      readonly whole: number;
      constructor(whole: number) { this.whole = whole; }
      toDisplay(stored: number) { return this.whole - stored; }
      fromDisplay(shown: number) { return this.whole - shown; }
      format(stored: number) { return `${this.toDisplay(stored)} of ${this.whole}`; }
    }
    const resolved = resolvePrefUnit(new Remaining(100));
    expect(resolved.toDisplay(30)).toBe(70);
    expect(resolved.toDisplayExact(30)).toBe(70);
    expect(resolved.fromDisplay(70)).toBe(30);
    expect(resolved.format(30)).toBe('70 of 100');
    expect(resolved.suffix).toBe('%');
  });

  it('tells the two forms apart', () => {
    expect(isPrefLinearUnit({ scale: 1 })).toBe(true);
    expect(isPrefLinearUnit({ toDisplay: (v) => v, fromDisplay: (v) => v })).toBe(false);
  });
});

describe('prefUnit', () => {
  it('stores the base unit and shows the display unit', () => {
    const cm = prefUnit(METRIC_MM, 'cm');
    expect(resolvePrefUnit(cm).toDisplay(25)).toBe(2.5);
    expect(resolvePrefUnit(cm).fromDisplay(2.5)).toBe(25);
    expect(cm.suffix).toBe('cm');
  });

  it('builds data: a unit comes back from JSON equal, and converts the same', () => {
    for (const unit of [prefUnit(METRIC_MM, 'cm'), prefUnit(ANGLE_RADIANS, 'deg', { places: 1, suffix: '°' }), prefUnit(TEMPERATURE_K, 'degC', { places: 2 })]) {
      const back = throughJson(unit);
      expect(back).toEqual(unit);
      expect(resolvePrefUnit(back).toDisplay(1.25)).toBe(resolvePrefUnit(unit).toDisplay(1.25));
      expect(resolvePrefUnit(back).format(1.25)).toBe(resolvePrefUnit(unit).format(1.25));
    }
    expect(prefUnit(METRIC_MM, 'cm')).toEqual({ suffix: 'cm', scale: 10, accepts: { mm: 0.1, cm: 1, m: 100, km: 100_000 } });
  });

  it('rounds what it shows to the places given, and nothing else', () => {
    const deg = resolvePrefUnit(prefUnit(ANGLE_RADIANS, 'deg', { places: 1 }));
    expect(deg.toDisplay(Math.PI / 3)).toBe(60);
    expect(deg.toDisplay(0.001)).toBe(0.1);
    expect(deg.fromDisplay(90)).toBeCloseTo(Math.PI / 2, 12);
  });

  it('accepts every unit in the system, scaled to the display unit, and its suffix', () => {
    const deg = prefUnit(ANGLE_RADIANS, 'deg', { suffix: '°' });
    expect(deg.suffix).toBe('°');
    expect(deg.accepts?.['°']).toBe(1);
    expect(deg.accepts?.deg).toBe(1);
    expect(deg.accepts?.turn).toBeCloseTo(360);
    expect(prefUnit(METRIC_MM, 'cm').accepts).toEqual({ mm: 0.1, cm: 1, m: 100, km: 100_000 });
  });

  it('reads a suffix that names another unit of the system as the display unit', () => {
    const cm = prefUnit(METRIC_MM, 'cm', { suffix: 'mm' });
    expect(cm.accepts?.mm).toBe(1);
    expect(prefUnitAccepts(cm).mm).toBe(1);
  });

  it('throws on a display unit the system does not have', () => {
    expect(() => prefUnit(METRIC_MM, 'ft')).toThrow(/unknown unit 'ft'/);
  });

  it('converts through an offset in both directions', () => {
    const c = resolvePrefUnit(prefUnit(TEMPERATURE_K, 'degC', { places: 2 }));
    expect(c.toDisplay(273.15)).toBe(0);
    expect(c.toDisplay(373.15)).toBe(100);
    expect(c.fromDisplay(0)).toBeCloseTo(273.15, 9);
  });

  it('accepts an offset unit as a scale rather than a bare factor', () => {
    const c = prefUnit(TEMPERATURE_K, 'degC');
    // Typing `0K` into a field showing degC is −273.15, not 0 — which a bare
    // factor cannot say.
    expect(c.accepts?.K).toEqual({ factor: 1, offset: -273.15 });
    // A pure scale stays a bare number, so the common table reads as one.
    expect(prefUnit(METRIC_MM, 'cm').accepts?.mm).toBe(0.1);
  });

  it('formats a stored value in the display unit', () => {
    expect(resolvePrefUnit(prefUnit(METRIC_MM, 'cm')).format(25)).toBe('2.5cm');
    expect(resolvePrefUnit(prefUnit(ANGLE_RADIANS, 'deg', { places: 1, suffix: '°' })).format(Math.PI)).toBe('180.0°');
  });
});

describe('prefDisplayBounds over a linear unit', () => {
  it('converts the ends as points and the step as a distance', () => {
    const leaf: PrefNumber = { kind: 'number', name: 'T', description: '', default: 300, min: 273.15, max: 373.15, step: 5, unit: { scale: 1, offset: 273.15, places: 2 } };
    expect(prefDisplayBounds(leaf)).toEqual({ min: 0, max: 100, step: 5 });
  });

  it('swaps the ends under a negative scale', () => {
    const leaf: PrefNumber = { kind: 'number', name: 'D', description: '', default: 0, min: 0, max: 10, step: 2, unit: { scale: -1, offset: 100 } };
    expect(prefDisplayBounds(leaf)).toEqual({ min: 90, max: 100, step: 2 });
    expect(prefDisplayBounds({ ...leaf, endless: 'max' }).endless).toBe('min');
    expect(prefDisplayBounds({ ...leaf, endless: 'both' }).endless).toBe('both');
    expect(prefDisplayBounds({ ...leaf, unit: { scale: 2 }, endless: 'max' }).endless).toBe('max');
  });
});

describe('prefUnitAccepts', () => {
  it('reads the display suffix as the display unit, beside what the unit accepts', () => {
    expect(prefUnitAccepts({ scale: 10, suffix: 'cm', accepts: { mm: 0.1 } })).toEqual({ cm: 1, mm: 0.1 });
    expect(prefUnitAccepts({ scale: 10, accepts: { mm: 0.1 } })).toEqual({ mm: 0.1 });
    expect(prefUnitAccepts({ scale: 10, suffix: 'mm', accepts: { mm: 0.1 } }).mm).toBe(1);
  });
});
