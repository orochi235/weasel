import { afterEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter, type RecordCache } from '@weasel-js/storage';
import { openSessionRecords } from './openSessionRecords';

vi.mock('./sessionStore', async (original) => ({
  ...(await original<typeof import('./sessionStore')>()),
  writeSession: (_primary: unknown, _dependents: unknown, records: RecordCache) => {
    records.set('test:partial', 'half-moved');
    return Promise.reject(new DOMException('full', 'QuotaExceededError'));
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it('stops writing the records it opened when moving the session out of localStorage throws', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  localStorage.setItem('test:scene', JSON.stringify({ version: 3, nodes: [], savedAt: 1_000 }));
  const storage = createMemoryAdapter();
  expect(await openSessionRecords({ storage, primaryKey: 'test:scene' })).toBeUndefined();
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(await storage.get('test:partial')).toBeUndefined();
});
