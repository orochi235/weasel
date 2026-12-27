// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { StorageAbsentError } from './absent';
import { openRecords } from './records';
import { urlHashAdapter } from './urlHashAdapter';

describe('in a server render, with no window', () => {
  it('has none', () => expect(typeof window).toBe('undefined'));

  it('rejects every read and write, a delete of a record it does not hold among them', async () => {
    const calls = [
      () => urlHashAdapter.get('a'),
      () => urlHashAdapter.list(''),
      () => urlHashAdapter.set('a', 1),
      () => urlHashAdapter.set('gone', undefined),
      () => urlHashAdapter.delete('gone'),
    ];
    for (const call of calls) await expect(call()).rejects.toThrow(StorageAbsentError);
    urlHashAdapter.subscribe!('', () => {})();
  });

  it('leaves a cache unread, holding its writes', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const cache = await openRecords({ storage: urlHashAdapter, prefix: 'p:' });
    expect(cache.writable).toBe(false);
    cache.delete('a');
    expect(await cache.flush()).toBe(false);
    expect(cache.pending('a')).toBe(true);
    await cache.close();
  });
});
