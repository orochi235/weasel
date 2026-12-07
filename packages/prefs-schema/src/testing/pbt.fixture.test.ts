import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { PrefNumber, PrefObject, PrefString } from '../schema';
import { admits, valueOf } from './pbt.fixture';

const sample = (arbitrary: fc.Arbitrary<unknown>) => fc.sample(arbitrary, { numRuns: 200, seed: 1 });

describe('the property fixture', () => {
  it("admits and makes a string only as long as the leaf's maxLength", () => {
    const short: PrefString = { kind: 'string', name: 'S', description: '', default: '', maxLength: 2 };
    expect(admits(short, 'abc')).toBe(false);
    expect(admits(short, 'ab')).toBe(true);
    expect(sample(valueOf(short)).every((text) => (text as string).length <= 2)).toBe(true);
  });

  it("reads an object's fields under a section as its own", () => {
    const width: PrefNumber = { kind: 'number', name: 'Width', description: '', default: 1, min: 0, max: 10 };
    const box = {
      kind: 'object', name: 'Box', description: '', default: {},
      children: { appearance: { name: 'Appearance', members: { width } } },
    } as unknown as PrefObject;
    expect(admits(box, { width: 'wrong' })).toBe(false);
    expect(admits(box, { width: 4 })).toBe(true);
    expect(sample(valueOf(box)).some((value) => Object.hasOwn(value as object, 'width'))).toBe(true);
    expect(sample(valueOf(box)).every((value) => !Object.hasOwn(value as object, 'appearance'))).toBe(true);
  });
});
