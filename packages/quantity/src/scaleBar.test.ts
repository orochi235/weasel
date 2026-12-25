import { describe, expect, it } from 'vitest';
import { scaleBar } from './scaleBar';
import type { UnitScope } from './scope';
import { IMPERIAL_INCHES, METRIC_MM } from './units';

const INCHES: UnitScope = { system: IMPERIAL_INCHES };
const MM: UnitScope = { system: METRIC_MM, scale: 1 / 25.4 };

describe('scaleBar', () => {
  it('picks the longest 1-2-5 length that fits, labeled in the largest unit it fills', () => {
    expect(scaleBar({ pxPerUnit: 10, scopes: [INCHES] })).toEqual({ length: 12, px: 120, label: '1ft', unit: 'ft', places: 3, magnification: 1 });
    expect(scaleBar({ pxPerUnit: 100, scopes: [INCHES] })).toMatchObject({ length: 1, px: 100, label: '1in' });
  });

  it('measures in the innermost scope, converting at its boundary', () => {
    // 4px an inch is 4/25.4 px a millimeter: 500 mm is about 79 px; 1 m would be 157.
    const bar = scaleBar({ pxPerUnit: 4, scopes: [INCHES, MM] });
    expect(bar.length).toBe(500);
    expect(bar.label).toBe('50cm');
    expect(bar.unit).toBe('cm');
    expect(bar.px).toBeCloseTo(500 * 4 / 25.4);
  });

  it('reads a frame drawn at a declared magnification by its true lengths', () => {
    const bar = scaleBar({ pxPerUnit: 10, scopes: [INCHES, { ...INCHES, drawnAt: 0.4 }] });
    // An inch of the frame is 4 px on screen: 2 ft is 96 px, 5 ft would be 240.
    expect(bar).toEqual({ length: 24, px: 96, label: '2ft', unit: 'ft', places: 3, magnification: 0.4 });
  });

  it('chooses among the lengths it is given', () => {
    const lengths = [{ value: 1, unit: 'in' }, { value: 1, unit: 'ft' }, { value: 4, unit: 'ft' }];
    expect(scaleBar({ pxPerUnit: 2.5, scopes: [INCHES], lengths })).toMatchObject({ length: 48, label: '4ft' });
  });

  it('throws for an empty list of lengths rather than measuring NaN', () => {
    expect(() => scaleBar({ pxPerUnit: 2.5, scopes: [INCHES], lengths: [] })).toThrow(RangeError);
  });

  it('measures a length by the scopes\' factors alone, however far their offsets put zero', () => {
    const far: UnitScope = { system: IMPERIAL_INCHES, scale: { factor: 1, offset: 1e16 } };
    expect(scaleBar({ pxPerUnit: 10, scopes: [INCHES, far] })).toMatchObject({ length: 12, px: 120, label: '1ft' });
  });

  it('measures a given length in an offset unit as a span, by its factor alone', () => {
    const KELVIN: UnitScope = { system: { base: 'K', units: { K: 1, degC: { factor: 1, offset: 273.15 } } } };
    expect(scaleBar({ pxPerUnit: 1, scopes: [KELVIN], lengths: [{ value: 10, unit: 'degC' }] })).toMatchObject({ length: 10 });
  });

  it('keeps a default length that fits within the limit after rounding it', () => {
    const odd: UnitScope = { system: { base: 'u', units: { u: 1, odd: 1.234567890126 } } };
    const bar = scaleBar({ pxPerUnit: 1, maxPx: 1.234567890126, scopes: [odd] });
    expect(bar.px).toBeLessThanOrEqual(1.234567890126);
    expect(bar.label).toBe('1odd');
  });

  it('settles for the shortest when none fits', () => {
    expect(scaleBar({ pxPerUnit: 1e6, scopes: [INCHES] })).toMatchObject({ length: 0.001 });
  });
});

it("writes the label's number in the locale it is given", () => {
  expect(scaleBar({ pxPerUnit: 400, scopes: [INCHES], locale: 'de-DE' }).label).toBe('0,2in');
  expect(scaleBar({ pxPerUnit: 400, scopes: [INCHES], locale: 'en-US' }).label).toBe('0.2in');
});

describe('scaleBar below one of every unit', () => {
  const METERS: UnitScope = { system: { base: 'm', units: { mm: 0.001, m: 1, km: 1000 } } };
  const FEET: UnitScope = { system: { base: 'ft', units: { in: 1 / 12, ft: 1 } } };

  it('labels the bar in the smallest unit, not the base unit', () => {
    expect(scaleBar({ pxPerUnit: 1e8, scopes: [METERS] })).toMatchObject({ label: '0.001mm', unit: 'mm' });
    expect(scaleBar({ pxPerUnit: 1e10, scopes: [FEET] })).toMatchObject({ unit: 'in' });
  });
});

describe('scaleBar on a length the caller gives', () => {
  it('labels it with every place it is written with', () => {
    const lengths = [{ value: 0.0625, unit: 'in' }];
    expect(scaleBar({ pxPerUnit: 2000, scopes: [INCHES], lengths }).label).toBe('0.0625in');
    expect(scaleBar({ pxPerUnit: 2000, scopes: [INCHES], lengths: [{ value: 1 / 32, unit: 'in' }] }).label).toBe('0.03125in');
  });
});

describe('scaleBar in a unit whose factor is inexact in binary', () => {
  const POINTS: UnitScope = { system: { base: 'pt', units: { pt: 1, mm: 72 / 25.4, cm: 720 / 25.4, in: 72 } } };

  it('labels a large whole count in that unit', () => {
    // 500cm is 14173.2283465pt to twelve digits; read back it misses 500 by 1.5e-9.
    const bar = scaleBar({ pxPerUnit: 1, maxPx: 14200, scopes: [POINTS] });
    expect(bar.label).toBe('500cm');
  });
});

describe('scaleBar in a mirrored frame', () => {
  it('measures as the upright frame does', () => {
    const upright = scaleBar({ pxPerUnit: 10, scopes: [INCHES, { ...INCHES, drawnAt: 1 }] });
    const mirrored = scaleBar({ pxPerUnit: 10, scopes: [INCHES, { ...INCHES, drawnAt: -1 }] });
    expect(mirrored).toEqual({ ...upright, magnification: -1 });
    expect(mirrored).toMatchObject({ label: '1ft', px: 120 });
  });
});

describe('scaleBar on a round length that fills the limit exactly', () => {
  it('draws it, though the limit over the scale rounds just below it', () => {
    const MILLIMETERS: UnitScope = { system: METRIC_MM };
    expect(scaleBar({ pxPerUnit: 0.07, scopes: [MILLIMETERS] })).toMatchObject({ label: '2m', px: 140 });
    expect(scaleBar({ pxPerUnit: 0.07, scopes: [MILLIMETERS], lengths: [1000, 2000] })).toMatchObject({ length: 2000, px: 140 });
  });
});

describe('scaleBar on a given length that is a whole number of no unit', () => {
  it('labels it in the unit it was written in', () => {
    expect(scaleBar({ pxPerUnit: 5, scopes: [INCHES], lengths: [{ value: 14.5, unit: 'in' }] }))
      .toMatchObject({ label: '14.5in', unit: 'in', places: 3 });
    expect(scaleBar({ pxPerUnit: 5, scopes: [INCHES], lengths: [{ value: 30.25, unit: 'in' }] }))
      .toMatchObject({ label: '30.25in', unit: 'in' });
    expect(scaleBar({ pxPerUnit: 5, scopes: [INCHES], lengths: [{ value: 1.5, unit: 'ft' }] }))
      .toMatchObject({ label: '18in', unit: 'in' });
  });
});
