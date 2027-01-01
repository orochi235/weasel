import type { PrefLeaf } from '@weasel-js/prefs';
import { expect, it } from 'vitest';
import { loneLeafContext } from './leafContext';

it('marks a leaf holding nothing unset, so its control does not show the default as held', () => {
  const pref = { kind: 'number', name: 'Size', description: '', default: 12 } as unknown as PrefLeaf;
  expect(loneLeafContext('size', pref, undefined, () => {}).unset).toBe(true);
  expect(loneLeafContext('size', pref, 12, () => {}).unset).toBe(false);
});

it('reads and writes another setting without changing its own value', () => {
  const pref: PrefLeaf = { kind: 'action', name: 'Reset', description: '', default: undefined, run: () => {} };
  const own: unknown[] = [];
  const writes: unknown[] = [];
  const options = { values: { zoom: 2 }, onChangeAt: (path: string, value: unknown) => writes.push([path, value]) };
  const ctx = loneLeafContext('reset', pref, undefined, (value) => own.push(value), options);
  expect(ctx.source.valueAt('zoom').value).toBe(2);
  ctx.source.write('zoom', 1);
  loneLeafContext('reset', pref, undefined, (value) => own.push(value)).source.write('zoom', 1);
  expect(writes).toEqual([['zoom', 1]]);
  expect(own).toEqual([]);
});
