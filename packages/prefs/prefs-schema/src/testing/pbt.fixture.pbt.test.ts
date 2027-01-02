import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { PrefNumber, PrefObject, PrefString, PrefUnion } from '../index';
import { admits, sameValue, valueOf as valueFor } from './pbt.fixture';

const sample = async (arbitrary: fc.Arbitrary<unknown>) => await fc.sample(arbitrary, { numRuns: 200, seed: 1 });

describe('the property fixture', () => {
  it("admits and makes a string only as long as the leaf's maxLength", async () => {
    const short: PrefString = { kind: 'string', name: 'S', description: '', default: '', maxLength: 2 };
    expect(admits(short, 'abc')).toBe(false);
    expect(admits(short, 'ab')).toBe(true);
    expect((await sample(valueFor(short))).every((text) => (text as string).length <= 2)).toBe(true);
  });

  it('tells a list from one with a hole where it held an entry, either way round', () => {
    const holed = new Array<unknown>(1);
    expect(sameValue(holed, [5])).toBe(false);
    expect(sameValue([5], holed)).toBe(false);
  });

  it('makes numbers for a leaf bounded on one side past a million', async () => {
    const high: PrefNumber = { kind: 'number', name: 'N', description: '', default: 2_000_000, min: 2_000_000 };
    const low: PrefNumber = { kind: 'number', name: 'N', description: '', default: -2_000_000, max: -2_000_000 };
    expect((await sample(valueFor(high))).every((n) => admits(high, n))).toBe(true);
    expect((await sample(valueFor(low))).every((n) => admits(low, n))).toBe(true);
  });

  it("reads an object's fields under a section as its own", async () => {
    const width: PrefNumber = { kind: 'number', name: 'Width', description: '', default: 1, min: 0, max: 10 };
    const box = {
      kind: 'object', name: 'Box', description: '', default: {},
      children: { appearance: { name: 'Appearance', members: { width } } },
    } as unknown as PrefObject;
    expect(admits(box, { width: 'wrong' })).toBe(false);
    expect(admits(box, { width: 4 })).toBe(true);
    expect((await sample(valueFor(box))).some((value) => Object.hasOwn(value as object, 'width'))).toBe(true);
    expect((await sample(valueFor(box))).every((value) => !Object.hasOwn(value as object, 'appearance'))).toBe(true);
  });

  it('reads and makes a dotted field as a field of a field', async () => {
    const angle: PrefNumber = { kind: 'number', name: 'Angle', description: '', default: 0, min: 0, max: 90 };
    const width: PrefNumber = { kind: 'number', name: 'Width', description: '', default: 1, min: 0, max: 10 };
    const pen = { kind: 'object', name: 'Pen', description: '', default: {}, children: { 'nib.angle': angle, 'nib.width': width } } as PrefObject;
    expect(admits(pen, { nib: { angle: 'wrong' } })).toBe(false);
    expect(admits(pen, { nib: { angle: 45, width: 2 } })).toBe(true);
    const made = await sample(valueFor(pen));
    expect(made.every((value) => !Object.hasOwn(value as object, 'nib.angle') && !Object.hasOwn(value as object, 'nib.width'))).toBe(true);
    expect(made.some((value) => { const nib = (value as { nib?: object }).nib; return nib !== undefined && Object.keys(nib).length === 2; })).toBe(true);
    expect(made.every((value) => admits(pen, value))).toBe(true);
  });

  it('reads and makes a dotted tag as a field of a field', async () => {
    const size: PrefNumber = { kind: 'number', name: 'Size', description: '', default: 1, min: 0, max: 10 };
    const paint = {
      kind: 'union', name: 'Paint', description: '', default: { paint: { type: 'solid' } }, tag: 'paint.type',
      variants: { solid: { kind: 'object', name: 'Solid', description: '', default: {}, children: { size } } },
    } as unknown as PrefUnion;
    expect(admits(paint, { paint: { type: 'solid' }, size: 'wrong' })).toBe(false);
    expect(admits(paint, { paint: { type: 'solid' }, size: 3 })).toBe(true);
    expect(admits(paint, { 'paint.type': 'solid' })).toBe(false);
    const made = await sample(valueFor(paint));
    expect(made.every((value) => (value as { paint?: { type?: string } }).paint?.type === 'solid' && !Object.hasOwn(value as object, 'paint.type'))).toBe(true);
    expect(made.every((value) => admits(paint, value))).toBe(true);
  });
});
