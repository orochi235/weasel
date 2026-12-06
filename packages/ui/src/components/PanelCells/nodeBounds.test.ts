import { describe, expect, it } from 'vitest';
import type { PrefLeaf, PrefNumber } from '@weasel-js/prefs';
import { boundAt, leafAcross } from './nodeBounds';
import type { PanelRecord } from './model';

const num = (extra: Record<string, unknown>): PrefLeaf => ({ kind: 'number', name: 'N', description: '', default: 0, ...extra }) as PrefLeaf;
const object = (children: Record<string, unknown>): PrefLeaf => ({ kind: 'object', name: 'O', description: '', default: {}, children }) as PrefLeaf;
const capAt = (path: string) => ({ maxAt: (read: (p: string) => unknown) => read(path) });
const record = (values: Record<string, unknown>): PanelRecord => ({ valueAt: (path) => values[path] });

describe('leafAcross', () => {
  it('draws a bounded number over a very large selection with the loosest bound', () => {
    const leaf = { kind: 'number', name: 'W', description: '', default: 0, maxAt: (read: (p: string) => unknown) => read('data.cap') } as unknown as PrefLeaf;
    const records = Array.from({ length: 500_000 }, (_, i) => record({ 'data.cap': i % 7 }));
    expect((leafAcross(leaf, records) as PrefNumber).max).toBe(6);
  });
});

describe('boundAt', () => {
  it('holds a field under a dotted key to its record, where the write nests it', () => {
    const leaf = object({ 'nib.angle': num(capAt('data.cap')) });
    expect(boundAt(leaf, record({ 'data.cap': 30 }), { nib: { angle: 60 } }, { nib: { angle: 10 } })).toEqual({ nib: { angle: 30 } });
  });
});
