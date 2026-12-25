import { expect, it } from 'vitest';
import { formatUnit, IMPERIAL_INCHES, resolveUnit, systemNameOf } from './units';
import { qty } from './view';
import { tag } from './quantity';
import { bytes, unit } from './kinds/measure';
import { duration } from './kinds/duration';
import { parseUnitExpr, resolveUnitExpr } from './unitExpr';
import { registerUnit } from './catalog';
import { rescaledTones, toneAt, type Tones } from './tones';
import { scaleBar } from './scaleBar';
import { toRoot, fromRoot, lengthInRoot } from './scope';

const axes = { base: 'up', units: { up: 1, down: -1 } };

it('measures reflected scopes and reversed units as distances', () => {
  const root = { system: axes };
  const reflected = { ...root, scale: -1 };
  expect(scaleBar({ scopes: [root, reflected], pxPerUnit: 10 })).toEqual(scaleBar({ scopes: [root], pxPerUnit: 10 }));
  expect(scaleBar({ scopes: [root], pxPerUnit: 2, lengths: [{ value: 10, unit: 'down' }] }))
    .toMatchObject({ px: 20, length: 10, label: '10up' });
});

it('includes round lengths at an exact decimal fit', () => {
  const scopes = [{ system: { base: 'm', units: { m: 1, dm: 0.1 } } }];
  expect(scaleBar({ scopes, pxPerUnit: 100, maxPx: 2 }).px).toBe(2);
  expect(scaleBar({ scopes, pxPerUnit: 100, maxPx: 1.99 }).px).toBe(1);
});

const stops = [
  { from: 0, data: { color: '#0000ff', name: 'cold' } },
  { from: 10, data: { color: '#ff0000', name: 'hot' } },
];
it.each<Tones>([{ stops }, { stops, blend: true }, { stops, over: [10, 10] }])(
  'preserves tone ownership and color across a reversing conversion (%j)',
  (tones) => {
    const convert = (n: number) => 273.15 - n;
    const mapped = rescaledTones(tones, convert, true);
    const restored = rescaledTones(mapped, convert, true);
    for (const n of [-1, 0, 1, 5, 9, 9.999, 10, 10.001, 11]) {
      expect(toneAt(mapped, convert(n))).toEqual(toneAt(tones, n));
      expect(toneAt(restored, n)).toEqual(toneAt(tones, n));
    }
  },
);

it('retains exact values at equal scales and decimal halves across offsets', () => {
  expect(qty(tag(0.1, unit(), 'ft')).to('ft', IMPERIAL_INCHES).value).toBe(0.1);
  const system = { base: 'K', units: { K: 1, degC: { factor: 1, offset: 273.15 } } };
  expect(formatUnit(274.155, 'degC', system)).toBe('1.01degC');
  expect(qty(tag(274.155, unit(), 'K')).to('degC', system).value).toBe(1.005);
  expect(resolveUnit({ value: 1.005, unit: 'degC' }, system)).toBe(274.155);
});

it('keeps the previously displayed unit available as input', () => {
  const feet = qty(18, unit('in', { accepts: { ft: 12 } })).to('ft', IMPERIAL_INCHES);
  expect(feet.parse('18in')).toBe(1.5);
  expect(feet.parse('1.5ft')).toBe(1.5);
  expect(qty(18, unit('in')).to('ft', IMPERIAL_INCHES).parse('18in')).toBe(1.5);
});

it('resolves catalog spellings only through their active owner', () => {
  const release = registerUnit({ name: 'test unit', symbol: '″', spoken: ['test unit', 'test units'] });
  try {
    expect(systemNameOf(IMPERIAL_INCHES, '″')).toBeUndefined();
    expect(() => resolveUnit({ value: 1, unit: '″' }, IMPERIAL_INCHES)).toThrow(/unknown unit/);
  } finally {
    release();
  }
  expect(resolveUnit({ value: 1, unit: '″' }, IMPERIAL_INCHES)).toBe(1);
});

it('formats infinite coordinates in the direction of the display axis', () => {
  expect(formatUnit(Infinity, 'down', axes)).toBe('\u2212∞');
  expect(formatUnit(-Infinity, 'down', axes)).toBe('∞');
});

it('pads the shortest decimal representation with zeros', () => {
  expect(formatUnit(0.1, 'in', IMPERIAL_INCHES, { places: 20, pad: true })).toBe('0.10000000000000000000in');
  expect(formatUnit(0.1, 'in', IMPERIAL_INCHES, { places: 20 })).toBe('0.1in');
});

it('recognizes complete exponent-like and digit-leading unit names', () => {
  const system = { base: 'm', units: { m: 1, E3: 7, '1/s': 1, s: 1 } };
  expect(resolveUnitExpr('1E3', { unitSystem: system })).toBe(7);
  expect(resolveUnitExpr('1E3m', { unitSystem: system })).toBe(1000);
  expect(resolveUnitExpr('1E30m', { unitSystem: system })).toBe(1e30);
  expect(parseUnitExpr('51/s', system)).toEqual({ op: 'value', value: 5, unit: '1/s' });
  for (const name of Object.keys(system.units)) {
    for (const value of [0, 0.25, 5, 51, 1e21]) {
      const written = formatUnit(resolveUnit({ value, unit: name }, system), name, system);
      expect(parseUnitExpr(written, system)).toEqual({ op: 'value', value, unit: name });
    }
  }
});

it('only treats signs on a literal as part of a temperature point', () => {
  const unitSystem = { base: 'K', units: { K: 1, degC: { factor: 1, offset: 273.15 } } };
  expect(resolveUnitExpr('-10degC', { unitSystem })).toBeCloseTo(263.15);
  expect(() => resolveUnitExpr('-(10degC)', { unitSystem })).toThrow(/point/);
  expect(() => resolveUnitExpr('+(10degC)', { unitSystem })).toThrow(/point/);
});

it('converts only at boundaries between scopes', () => {
  const root = { system: axes, scale: { factor: 4, offset: 100 } };
  const nested = { system: axes, scale: { factor: -2, offset: 3 } };
  expect(toRoot(5, [root])).toBe(5);
  expect(toRoot(5, [root, nested])).toBe(-7);
  expect(fromRoot(-7, [root, nested])).toBe(5);
  expect(lengthInRoot([root, nested])).toBe(-2);
});

it('converts a byte count with qty().to and still shows and reads the same amount', () => {
  const BYTES = { base: 'B', units: { B: 1, kB: 1e3, MB: 1e6 } };
  const mb = qty(1_500_000, bytes()).to('MB', BYTES);
  expect(mb.value).toBe(1.5);
  expect(mb.text).toBe(qty(1_500_000, bytes()).text);
  expect(mb.spoken).toBe(qty(1_500_000, bytes()).spoken);
  expect(mb.parse('2 MB')).toBe(2);
  expect(qty(tag(2, bytes(), 'kB')).text).toBe('2 kB');
});

it('converts an untagged duration from the seconds it counts, not the system base', () => {
  const TIME = { base: 'ms', units: { ms: 1, s: 1000, min: 60_000 } };
  const minutes = qty(90, duration()).to('min', TIME);
  expect(minutes.value).toBe(1.5);
  expect(minutes.text).toBe('1:30');
});
