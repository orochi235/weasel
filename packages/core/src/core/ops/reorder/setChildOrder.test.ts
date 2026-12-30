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

it('rolls back in-place writes and captures the order a retry replaces', () => {
  const first = ['a', 'b', 'c'];
  const second = ['d', 'e'];
  let refuse = true;
  const adapter = {
    getChildren: (parent: string | null) => parent === 'P' ? first : second,
    setChildOrder(parent: string | null, ids: string[]) {
      if (refuse && parent === 'Q') throw new Error('refused');
      const current = this.getChildren(parent);
      current.splice(0, current.length, ...ids, ...current.filter((id) => !ids.includes(id)));
    },
  };
  const op = createSetChildOrderOp({ orders: [{ parentId: 'P', ids: ['b'] }, { parentId: 'Q', ids: ['e'] }] });
  expect(() => op.apply(adapter)).toThrow('refused');
  expect(first).toEqual(['a', 'b', 'c']);
  first.reverse();
  refuse = false;
  op.apply(adapter);
  op.invert().apply(adapter);
  expect(first).toEqual(['c', 'b', 'a']);
  expect(createSetChildOrderOp({ orders: [{ parentId: 'P', ids: ['c'] }] }).apply(adapter)).toBe(false);
});

it('replays the full result of a partial order through a prepared inverse', () => {
  let children = ['a', 'b', 'c'];
  const adapter = {
    getChildren: () => children,
    setChildOrder(_parent: string | null, ids: string[]) {
      children = [...ids, ...children.filter((id) => !ids.includes(id))];
    },
  };
  const op = createSetChildOrderOp({ orders: [{ parentId: 'P', ids: ['c'] }] });
  op.apply(adapter);
  const undo = op.invert();
  const redo = undo.invert();
  undo.apply(adapter);
  expect(children).toEqual(['a', 'b', 'c']);
  redo.apply(adapter);
  expect(children).toEqual(['c', 'a', 'b']);
});
