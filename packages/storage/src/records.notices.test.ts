import { expect, it } from 'vitest';
import { createMemoryAdapter } from './memory';
import { createRecordCache } from './records';

it('counts the notices raised and told, one being told and those waiting on it not told yet', () => {
  const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: '' });
  const seen: (number | undefined)[][] = [];
  cache.subscribe(([change]) => {
    if (change!.value === 1) {
      cache.set('n', 2);
      cache.set('m', 3);
    }
    seen.push([cache.notices?.told, cache.notices?.raised]);
  });
  cache.set('n', 1);
  expect(seen).toEqual([[0, 3], [1, 3], [2, 3]]);
  expect(cache.notices).toEqual({ told: 3, raised: 3 });
  expect(cache.detached().notices).toEqual({ told: 0, raised: 0 });
});
