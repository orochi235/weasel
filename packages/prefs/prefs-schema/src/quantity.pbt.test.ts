import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ANGLE_RADIANS, IMPERIAL_INCHES, METRIC_MM, resolveUnit, type UnitSystem } from '@weasel-js/quantity';
import { pref, prefQuantityIn, prefQuantityShown, repairPrefValue } from './index';
import { runs, timeoutFor } from './testing/pbt.fixture';

const KELVIN: UnitSystem = { base: 'K', units: { K: 1, degC: { factor: 1, offset: 273.15 }, degF: { factor: 5 / 9, offset: 459.67 * 5 / 9 }, below: -1 } };

const n = fc.double({ min: -1e6, max: 1e6, noNaN: true }).map((x) => (Math.abs(x) < 1e-9 ? 0 : x));

const held = fc.constantFrom(METRIC_MM, IMPERIAL_INCHES, ANGLE_RADIANS, KELVIN).chain((units) => {
  const unit = fc.constantFrom(...Object.keys(units.units));
  return fc.record({
    units: fc.constant(units),
    value: fc.record({ value: n, unit }),
    to: unit,
    bounds: fc.tuple(n, n).map(([a, b]) => ({ min: Math.min(a, b), max: Math.max(a, b) })),
  });
});

describe('a quantity, properties', () => {
  it('reads as an amount inside its bounds, and what it reads as reads as itself', async () => {
    await fc.assert(fc.property(held, ({ units, value, to, bounds }) => {
      const leaf = pref.quantity('Q', 0, units, bounds);
      const read = repairPrefValue(leaf, value) as { value: number; unit: string };
      const moved = prefQuantityIn(leaf, read, to);
      for (const q of [read, moved]) {
        const base = resolveUnit(q, units);
        expect(base).toBeGreaterThanOrEqual(bounds.min);
        expect(base).toBeLessThanOrEqual(bounds.max);
        expect(repairPrefValue(leaf, q)).toEqual(q);
        const shown = prefQuantityShown(leaf, q);
        // Several neighboring numbers can read back as the bound itself, and the shown one is any of them.
        const slack = 1e-12 * Math.max(Math.abs(shown.value!), 1);
        expect(shown.value).toBeGreaterThanOrEqual(shown.min! - slack);
        expect(shown.value).toBeLessThanOrEqual(shown.max! + slack);
      }
    }), runs(400));
  }, timeoutFor(400, 5));

  it('keeps its amount in another unit', async () => {
    await fc.assert(fc.property(held, ({ units, value, to }) => {
      const before = resolveUnit(value, units);
      const after = resolveUnit(prefQuantityIn(pref.quantity('Q', 0, units), value, to), units);
      expect(Math.abs(after - before)).toBeLessThanOrEqual(1e-14 * Math.max(Math.abs(before), 1000));
    }), runs(400));
  }, timeoutFor(400, 5));
});
