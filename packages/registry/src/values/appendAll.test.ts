import { describe, expect, it } from 'vitest';
import { appendAll } from './appendAll';

describe('appendAll', () => {
  it('appends each original item once when the source is the destination', () => {
    const out = [1, 2];
    appendAll(out, out);
    expect(out).toEqual([1, 2, 1, 2]);
  });

  it('appends more items than a spread call can pass', () => {
    const out = [0];
    appendAll(out, new Array<number>(500_000).fill(1));
    expect(out).toHaveLength(500_001);
  });
});
