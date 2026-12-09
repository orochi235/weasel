import type { PrefLeaf } from '@weasel-js/prefs';
import { expect, it } from 'vitest';
import { loneLeafContext } from './leafContext';

it('marks a leaf holding nothing unset, so its control does not show the default as held', () => {
  const pref = { kind: 'number', name: 'Size', description: '', default: 12 } as unknown as PrefLeaf;
  expect(loneLeafContext('size', pref, undefined, () => {}).unset).toBe(true);
  expect(loneLeafContext('size', pref, 12, () => {}).unset).toBe(false);
});
