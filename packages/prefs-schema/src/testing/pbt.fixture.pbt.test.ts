import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { PrefNumber, PrefObject, PrefString } from '../schema';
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
});
