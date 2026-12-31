import { describe, expect, it } from 'vitest';
import { widthWithTabs } from './tabStops';

describe('widthWithTabs', () => {
  it('reads only the tabs on the line it measures, however many came before', () => {
    // Rows of `a\tb\n`: entries 4r, 4r+1, 4r+2, 4r+3, the tab at 4r+1.
    const rows = 5000;
    const tabs = Array.from({ length: rows }, (_, r) => 4 * r + 1);
    let reads = 0;
    const counted = new Proxy(tabs, {
      get(target, key, receiver) {
        if (typeof key === 'string' && /^\d+$/.test(key)) reads++;
        return Reflect.get(target, key, receiver);
      },
    });
    const stop = { stop: 8, min: 0.5 };
    let total = 0;
    for (let r = 0; r < rows; r++) {
      total += widthWithTabs(4 * r, 4 * r + 3, counted, () => stop, (s, e) => e - s);
    }
    expect(total).toBe(rows * 9);
    // A binary search to the line's first tab, then its own tab and the one past it.
    expect(reads / rows).toBeLessThan(Math.log2(rows) + 4);
  });
});
