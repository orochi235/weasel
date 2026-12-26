import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from './memory';
import { createRecordCache, openRecords, openRecordsSync } from './records';
import type { StorageAdapter } from './types';

/** Storage whose writes wait until the test answers each, oldest first by key. */
function answeredWrites() {
  const waiting: { key: string; value: unknown; answer(ok: boolean): void }[] = [];
  const storage: StorageAdapter = {
    ...createMemoryAdapter(),
    set: (key, value) =>
      new Promise((resolve, reject) => {
        waiting.push({ key, value, answer: (ok) => (ok ? resolve() : reject(new Error('full'))) });
      }),
  };
  const answer = async (key: string, ok: boolean): Promise<void> => {
    const at = waiting.findIndex((w) => w.key === key);
    if (at < 0) throw new Error(`no write to ${key} is waiting`);
    waiting.splice(at, 1)[0]!.answer(ok);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { storage, waiting, answer };
}

describe('what a flush answers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('is false while a write already on its way when it was called has not landed', async () => {
    const { storage, answer } = answeredWrites();
    const cache = createRecordCache({ storage, prefix: 'p:', retryMs: false });
    cache.set('a', 1);
    void cache.flush();
    cache.set('b', 1);
    const second = cache.flush();
    await answer('p:a', false);
    await answer('p:a', false);
    await answer('p:b', true);
    expect(await second).toBe(false);
    expect(cache.pending('a')).toBe(true);
  });

  it('is true once a newer edit of a write that had failed lands', async () => {
    const { storage, answer } = answeredWrites();
    const cache = createRecordCache({ storage, prefix: 'p:', retryMs: false });
    cache.set('x', 1);
    void cache.flush();
    await answer('p:x', false);
    cache.set('y', 1);
    void cache.flush();
    const flushed = cache.flush();
    cache.set('x', 2);
    await answer('p:x', false);
    await answer('p:y', true);
    await answer('p:x', true);
    expect(await flushed).toBe(true);
  });

  it('waits for the retry a close takes over', async () => {
    const { storage, answer } = answeredWrites();
    const cache = createRecordCache({ storage, prefix: 'p:', retryMs: false });
    cache.set('x', 1);
    cache.set('y', 1);
    void cache.flush();
    await answer('p:x', false);
    const flushed = cache.flush();
    const closed = cache.close();
    await answer('p:y', true);
    await answer('p:x', true);
    expect([await flushed, await closed]).toEqual([true, true]);
  });

  it('sends one batch for every debounce that ran out behind a slow write', async () => {
    const { storage, waiting, answer } = answeredWrites();
    const cache = createRecordCache({ storage, prefix: 'p:', debounceMs: 10, maxWaitMs: 10 });
    cache.set('a', 0);
    await vi.advanceTimersByTimeAsync(10);
    for (let i = 1; i <= 20; i++) {
      cache.set('a', i);
      await vi.advanceTimersByTimeAsync(10);
    }
    expect(waiting).toHaveLength(1);
    await answer('p:a', true);
    expect(waiting.map((w) => w.value)).toEqual([20]);
    await answer('p:a', true);
    expect(waiting).toEqual([]);
    expect(cache.pending('a')).toBe(false);
  });

  it('tells the opener writes are drained, once a flush, though it had nothing to send', async () => {
    const drained = vi.fn();
    const cache = openRecordsSync({ storage: createMemoryAdapter(), prefix: 'p:' }, drained);
    await cache.flush();
    expect(drained).toHaveBeenCalledTimes(1);
    cache.set('a', 1);
    await cache.flush();
    expect(drained).toHaveBeenCalledTimes(2);
    await cache.close();
  });

  it('tells the opener writes are drained, once, when stopping drops a write that was waiting to be retried', async () => {
    const drained = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = { ...createMemoryAdapter(), set: async () => { throw new Error('offline'); } };
    const cache = openRecordsSync({ storage, prefix: 'p:' }, drained);
    cache.set('a', 1);
    expect(await cache.flush()).toBe(false);
    expect(drained).not.toHaveBeenCalled();
    cache.stopWriting();
    await Promise.resolve();
    expect(drained).toHaveBeenCalledTimes(1);
    await cache.close();
    warn.mockRestore();
  });

  it('leaves a record closed over an unread store pending', async () => {
    const storage: StorageAdapter = { ...createMemoryAdapter(), list: async () => { throw new Error('blocked'); } };
    const cache = await openRecords({ storage, prefix: 'p:', retryMs: false });
    cache.set('a', 1);
    expect(await cache.close()).toBe(false);
    expect(cache.pending('a')).toBe(true);
    expect(cache.get('a')).toBe(1);
  });
});
