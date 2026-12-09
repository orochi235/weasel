import { describe, expect, it } from 'vitest';
import { appendAll } from './appendAll';

describe('appendAll', () => {
  it('appends more items than a spread call can pass', () => {
    const out = [0];
    appendAll(out, new Array<number>(500_000).fill(1));
    expect(out).toHaveLength(500_001);
  });
});
