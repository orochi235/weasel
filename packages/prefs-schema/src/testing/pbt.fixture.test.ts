import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { PrefString } from '../schema';
import { admits, valueOf } from './pbt.fixture';

const sample = (arbitrary: fc.Arbitrary<unknown>) => fc.sample(arbitrary, { numRuns: 200, seed: 1 });

describe('the property fixture', () => {
  it("admits and makes a string only as long as the leaf's maxLength", () => {
    const short: PrefString = { kind: 'string', name: 'S', description: '', default: '', maxLength: 2 };
    expect(admits(short, 'abc')).toBe(false);
    expect(admits(short, 'ab')).toBe(true);
    expect(sample(valueOf(short)).every((text) => (text as string).length <= 2)).toBe(true);
  });
});
