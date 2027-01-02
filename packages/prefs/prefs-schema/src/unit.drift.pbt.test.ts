import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import { resolvePrefUnit } from '@weasel-js/prefs-kernel';
import { formatUnit } from '@weasel-js/quantity';
import { runs } from './testing/pbt.fixture';

// The kernel writes out its own number formatting so as to depend on nothing; this is what keeps it quantity's.
it('formats a linear unit as formatUnit does', async () => {
  const n = fc.oneof(fc.double({ noNaN: true }), fc.integer({ min: -1e6, max: 1e6 }).map((v) => v / 1000), fc.constantFrom(0, -0, Infinity, -Infinity, 1e21, -0.0001));
  const scale = fc.constantFrom(1, 10, 0.1, 25.4, Math.PI / 180, 1e-9);
  const offset = fc.constantFrom(0, 273.15, -32, 0.1);
  await fc.assert(fc.property(n, scale, offset, fc.option(fc.integer({ min: 0, max: 6 }), { nil: undefined }), (value, factor, at, places) => {
    const theirs = formatUnit(value, 'u', { base: 'b', units: { u: { factor, offset: at } } }, { places: places ?? 2, suffix: false, pad: places !== undefined });
    expect(resolvePrefUnit({ scale: factor, offset: at, places }).format(value)).toBe(theirs);
  }), runs(500));
});
