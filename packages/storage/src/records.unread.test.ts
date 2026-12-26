import { afterEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from './memory';
import { openRecordsUnread } from './records';

afterEach(() => vi.restoreAllMocks());

it('opens at once and begins reading, holding writes until the read lands', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const backing = new Map<string, unknown>([['p.a', 1], ['p.b', 2]]);
  const { listSync: _, ...storage } = createMemoryAdapter(backing);
  const list = vi.spyOn(storage, 'list');
  const drained = vi.fn();
  const cache = openRecordsUnread({ storage, prefix: 'p.' }, drained);
  expect([list.mock.calls.length, cache.writable, cache.entries()]).toEqual([1, false, []]);
  const heard: unknown[] = [];
  cache.subscribe((changes) => heard.push(...changes));
  cache.set('b', 3);
  await cache.whenRead();
  expect([cache.writable, cache.entries(), warn.mock.calls]).toEqual([true, [['b', 3], ['a', 1]], []]);
  expect(heard).toEqual([{ name: 'b', value: 3, origin: 'local' }, { name: 'a', value: 1, origin: 'remote' }]);
  expect([await cache.flush(), backing.get('p.b')]).toEqual([true, 3]);
  await Promise.resolve();
  expect(drained).toHaveBeenCalled();
  await cache.close();
});

it('tries a read that failed again', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const memory = createMemoryAdapter(new Map([['p.a', 1]]));
  let away = true;
  const list = async (prefix: string) => {
    if (away) throw new Error('away');
    return memory.list(prefix);
  };
  const cache = openRecordsUnread({ storage: { ...memory, list }, prefix: 'p.', retryMs: 1 });
  await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
  away = false;
  await cache.whenRead();
  expect(cache.get('a')).toBe(1);
  await cache.close();
});
