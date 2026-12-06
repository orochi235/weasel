import { describe, expect, it } from 'vitest';
import type { PrefLeaf, PrefNumber } from '@weasel-js/prefs';
import { leafAcross } from './nodeBounds';
import type { PanelRecord } from './model';

const record = (values: Record<string, unknown>): PanelRecord => ({ valueAt: (path) => values[path] });

describe('leafAcross', () => {
  it('draws a bounded number over a very large selection with the loosest bound', () => {
    const leaf = { kind: 'number', name: 'W', description: '', default: 0, maxAt: (read: (p: string) => unknown) => read('data.cap') } as unknown as PrefLeaf;
    const records = Array.from({ length: 500_000 }, (_, i) => record({ 'data.cap': i % 7 }));
    expect((leafAcross(leaf, records) as PrefNumber).max).toBe(6);
  });
});
