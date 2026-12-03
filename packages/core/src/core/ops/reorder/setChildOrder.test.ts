import { describe, expect, it } from 'vitest';
import { createSetChildOrderOp } from './setChildOrder';

describe('createSetChildOrderOp', () => {
  it('puts back the parents it reordered when a later parent refuses its order', () => {
    const order = new Map<string | null, string[]>([['P', ['a', 'b']], ['Q', ['c', 'd']]]);
    const adapter = {
      getChildren: (p: string | null) => (order.get(p) ?? []).slice(),
      setChildOrder: (p: string | null, ids: string[]) => {
        if (p === 'Q') throw new Error('refused');
        order.set(p, ids);
      },
    };
    const op = createSetChildOrderOp({ orders: [{ parentId: 'P', ids: ['b', 'a'] }, { parentId: 'Q', ids: ['d', 'c'] }] });
    expect(() => op.apply(adapter)).toThrow('refused');
    expect(order.get('P')).toEqual(['a', 'b']);
  });
});
