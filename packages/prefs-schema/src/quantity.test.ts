import { describe, expect, it } from 'vitest';
import { METRIC_MM } from '@weasel-js/quantity';
import { pref, prefJudge, prefLeafLacks, prefQuantityIn, prefQuantityShown, prefQuantityWith, prefReader, repairPrefValue, type PrefLeaf } from './index';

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

  it('is compared in the base unit by a condition', () => {
    const schema = pref.group('Page', { margin });
    const holds = (value: unknown, test: object) =>
      prefJudge(schema, prefReader(schema, { margin: value }))({ path: 'margin', ...test }, 'showIf');
    expect(holds({ value: 1, unit: 'cm' }, { above: 5 })).toBe(true);
    expect(holds({ value: 4, unit: 'mm' }, { above: 5 })).toBe(false);
    expect(holds({ value: 1, unit: 'cm' }, { is: 10 })).toBe(true);
    expect(holds(undefined, { atLeast: 12 })).toBe(true);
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

  it('says what it lacks without its units', () => {
    expect(prefLeafLacks({ kind: 'quantity', name: 'Q', description: '', default: 1 } as PrefLeaf)).toBe('units');
  });
});
