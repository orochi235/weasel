import { describe, expect, it } from 'vitest';
import { ANGLE_RADIANS, METRIC_MM, resolveUnit, type Quantity } from '@weasel-js/quantity';
import { pref, prefJudge, prefLeafLacks, prefQuantityHeld, prefQuantityIn, prefQuantityShown, prefQuantityWith, prefReader, repairPrefValue, type PrefLeaf } from './index';

const margin = pref.quantity('Margin', { value: 12, unit: 'mm' }, METRIC_MM, { min: 0, max: 100 });

describe('a quantity leaf', () => {
  it('reads a stored value in the unit it was stored in, and anything else as its default', () => {
    expect(repairPrefValue(margin, { value: 3, unit: 'cm' })).toEqual({ value: 3, unit: 'cm' });
    expect(repairPrefValue(margin, 7)).toBe(7);
    for (const bad of [{ value: 3, unit: 'lb' }, { value: 'x', unit: 'mm' }, { value: NaN, unit: 'mm' }, { unit: 'mm' }, 'x', null, []]) {
      expect(repairPrefValue(margin, bad)).toEqual({ value: 12, unit: 'mm' });
    }
  });

  it('holds a value to its bounds, which are in the base unit, without changing its unit', () => {
    expect(repairPrefValue(margin, { value: 30, unit: 'cm' })).toEqual({ value: 10, unit: 'cm' });
    expect(repairPrefValue(margin, { value: -1, unit: 'm' })).toEqual({ value: 0, unit: 'm' });
  });

  it('is held inside a bound its unit has no exact number for, and reads as itself after', () => {
    const turn = pref.quantity('Turn', 0, ANGLE_RADIANS, { max: 1 });
    const read = repairPrefValue(turn, { value: 60, unit: 'deg' });
    expect(resolveUnit(read as Quantity, ANGLE_RADIANS)).toBeLessThanOrEqual(1);
    expect(resolveUnit(read as Quantity, ANGLE_RADIANS)).toBeCloseTo(1, 14);
    expect(repairPrefValue(turn, read)).toEqual(read);
  });

  it('is compared in the base unit by a condition', () => {
    const schema = pref.group('Page', { margin });
    const holds = (value: unknown, test: object) =>
      prefJudge(schema, prefReader(schema, { margin: value }))({ path: 'margin', ...test }, 'showIf');
    expect(holds({ value: 1, unit: 'cm' }, { above: 5 })).toBe(true);
    expect(holds({ value: 4, unit: 'mm' }, { above: 5 })).toBe(false);
    expect(holds({ value: 1, unit: 'cm' }, { is: 10 })).toBe(true);
    expect(holds(undefined, { atLeast: 12 })).toBe(true);
    // Held to the leaf's most, 100 mm, as its field shows it.
    expect(holds({ value: 12, unit: 'cm' }, { above: 100 })).toBe(false);
    expect(holds({ value: 12, unit: 'cm' }, { is: 100 })).toBe(true);
    expect(holds({ value: 0, unit: 'cm' }, {})).toBe(false);
  });

  it('changes unit and keeps the length', () => {
    expect(prefQuantityIn(margin, { value: 12, unit: 'mm' }, 'cm')).toEqual({ value: 1.2, unit: 'cm' });
    expect(prefQuantityIn(margin, 25, 'cm')).toEqual({ value: 2.5, unit: 'cm' });
  });

  it('is shown and written in the unit it is held in, a bare number staying bare', () => {
    expect(prefQuantityShown(margin, { value: 3, unit: 'cm' })).toMatchObject({ value: 3, unit: 'cm', min: 0, max: 10 });
    expect(prefQuantityShown(margin, undefined)).toMatchObject({ value: undefined, unit: 'mm' });
    expect(prefQuantityWith(margin, { value: 3, unit: 'cm' }, 4, 'cm')).toEqual({ value: 4, unit: 'cm' });
    expect(prefQuantityWith(margin, 7, 8, 'mm')).toBe(8);
  });

  it('keeps the amount exactly where the new unit can hold it', () => {
    const turn = pref.quantity('Turn', 0, ANGLE_RADIANS);
    expect(prefQuantityIn(turn, { value: 180, unit: 'deg' }, 'rad')).toEqual({ value: Math.PI, unit: 'rad' });
  });

  it('shows a catalog spelling as the unit it spells, not another of the same size', () => {
    const length = pref.quantity('Length', 0, { base: 'in', units: { in: 1, tile: 12, ft: 12 } });
    expect(prefQuantityShown(length, { value: 2, unit: 'foot' })).toMatchObject({ value: 2, unit: 'ft' });
  });

  it('shows its bounds in order in a unit that counts down from the base', () => {
    const units = { base: 'up', units: { up: 1, down: -1 } };
    const shown = (bounds: object) => {
      const { min, max } = prefQuantityShown(pref.quantity('Depth', { value: 0, unit: 'down' }, units, bounds), { value: -2, unit: 'down' });
      return { min, max };
    };
    expect(shown({ min: 0, max: 10 })).toEqual({ min: -10, max: 0 });
    expect(shown({ min: 1 })).toEqual({ min: undefined, max: -1 });
    expect(shown({ max: 10 })).toEqual({ min: -10, max: undefined });
  });

  it('falls back to the base unit where its default is in a unit it does not have', () => {
    const stale = (bounds: object) => pref.quantity('Margin', { value: 12, unit: 'lb' }, METRIC_MM, bounds);
    expect(prefQuantityShown(stale({ max: 100 }), undefined)).toMatchObject({ value: undefined, unit: 'mm', max: 100 });
    expect(prefQuantityHeld(stale({}), undefined)).toBe(0);
    expect(prefQuantityHeld(stale({ min: 5 }), { value: 1, unit: 'lb' })).toBe(5);
    expect(prefQuantityWith(stale({ min: 5 }), undefined, 2, 'cm')).toEqual({ value: 2, unit: 'cm' });
  });

  it('is left as it reads by an edit that is no quantity of it', () => {
    const held = { value: 30, unit: 'mm' };
    for (const [value, unit] of [[NaN, 'mm'], [Infinity, 'cm'], [4, 'lb']] as const) {
      expect(prefQuantityWith(margin, held, value, unit)).toEqual(held);
      expect(prefQuantityWith(margin, { value: 3, unit: 'lb' }, value, unit)).toEqual({ value: 12, unit: 'mm' });
    }
  });

  it('says what it lacks without its units', () => {
    const lacks = (units?: unknown) => prefLeafLacks({ kind: 'quantity', name: 'Q', description: '', default: 1, units } as PrefLeaf);
    expect(lacks()).toBe('units');
    const unusable = [
      { base: 'mm' }, { base: 'mm', units: {} }, { base: 'mm', units: { cm: 10 } }, { units: { mm: 1 } },
      { base: 'mm', units: { mm: 1, cm: 0 } }, { base: 'mm', units: { mm: 1, cm: Infinity } }, { base: 'mm', units: { mm: 1, cm: '10' } },
      { base: 'mm', units: { mm: 1, cm: { factor: 0 } } }, { base: 'mm', units: { mm: 1, cm: { factor: 10, offset: NaN } } },
      { base: 'mm', units: { mm: 2, cm: 20 } }, { base: 'mm', units: { mm: { factor: 1, offset: 3 } } },
    ];
    for (const units of unusable) expect(lacks(units)).toBe('units');
    for (const units of [METRIC_MM, { base: 'up', units: { up: { factor: 1 }, down: -1 } }]) expect(lacks(units)).toBeUndefined();
  });

  it('keeps what is stored while its units cannot be read', () => {
    const units = { base: 'mm', units: { mm: 1, cm: 0 } };
    expect(repairPrefValue({ ...margin, units }, { value: 3, unit: 'cm' })).toEqual({ value: 3, unit: 'cm' });
  });
});
