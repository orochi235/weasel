import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { isStorageAbsent, StorageAbsentError } from './absent';

it('tells an absent store by its error from any realm, and nothing else', () => {
  const foreign: unknown = runInNewContext(`Object.assign(new Error('no window'), { name: 'StorageAbsentError' })`);
  expect(foreign instanceof Error).toBe(false);
  for (const error of [new StorageAbsentError('no window'), foreign]) expect(isStorageAbsent(error)).toBe(true);
  for (const error of [new Error('full'), null, undefined, 'StorageAbsentError']) expect(isStorageAbsent(error)).toBe(false);
});
