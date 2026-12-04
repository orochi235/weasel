import { describe, expect, it } from 'vitest';
import { CSS_LENGTH_UNITS } from './cssUnits';
import { resolveUnit } from './units';

describe('CSS_LENGTH_UNITS', () => {
  const css = { base: 'px', units: CSS_LENGTH_UNITS };

  it('puts 96 px, 72 pt, 6 pc, 2.54 cm, and 25.4 mm in an inch', () => {
    for (const [value, unit] of [[96, 'px'], [72, 'pt'], [6, 'pc'], [2.54, 'cm'], [25.4, 'mm'], [101.6, 'q']] as const) {
      expect(resolveUnit({ value, unit }, css)).toBeCloseTo(96);
    }
  });
});
