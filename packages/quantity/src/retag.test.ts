import { describe, expect, it } from 'vitest';
import { retag, type Tagged } from './quantity';

describe('retag', () => {
  it('widens a literal value to number, keeping the shape and the other fields', () => {
    // @ts-expect-error the result is 2, not the literal 1
    const one: 1 = retag(1 as const, 2);
    const tagged = { value: 1 as const, unit: 'mm', note: 'kept' };
    const moved: { value: number; unit: string; note: string } = retag(tagged, 2);
    const plain: Tagged = retag({ value: 3 } as Tagged, 4);
    expect([one, moved, plain]).toEqual([2, { value: 2, unit: 'mm', note: 'kept' }, { value: 4 }]);
  });
});
