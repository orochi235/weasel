import { describe, it, expect } from 'vitest';
import { orderLine, restoreRemoved } from './bidiLines';

describe('orderLine without an engine', () => {
  it('reads every line left to right in stored order, whatever its length', () => {
    for (const count of [0, 1, 3, 10, 3]) {
      const order = orderLine(null, 7, count);
      expect(order.visual).toEqual(Array.from({ length: count }, (_, i) => i));
      expect(order.levels).toEqual(new Array(count).fill(0));
    }
  });

  it('shares one order between lines of one length', () => {
    expect(orderLine(null, 9, 4)).toBe(orderLine(null, 0, 4));
  });
});

describe('restoreRemoved', () => {
  it('puts back a run of removed positions of any length, on the side the text reads toward', () => {
    const n = 300_000;
    const ltr = restoreRemoved([0], n, () => false);
    expect([ltr.length, ltr[0], ltr[1], ltr[n - 1]]).toEqual([n, 0, 1, n - 1]);
    const rtl = restoreRemoved([0], n, () => true);
    expect([rtl.length, rtl[0], rtl[n - 1]]).toEqual([n, n - 1, 0]);
  });
});
