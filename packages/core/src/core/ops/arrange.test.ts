import { describe, expect, it } from 'vitest';
import { createArrangeOp } from './arrange';

describe('createArrangeOp', () => {
  it('keys arrangements of different node sets apart, whatever their ids hold', () => {
    const keyOf = (ids: string[]) => {
      const op = createArrangeOp({ placed: ids.map((id) => ({ id, from: 0, to: 1 })) });
      return op.coalesceKey;
    };
    expect(keyOf(['a,b'])).not.toBe(keyOf(['a', 'b']));
    expect(keyOf(['b', 'a'])).toBe(keyOf(['a', 'b']));
  });
});
