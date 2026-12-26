import { describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from './memory';
import { createRecordCache, openRecordsSync, type OwnedRecordCache } from './records';
import type { SyncStorageAdapter } from './types';

/** A memory adapter whose writes wait until `release`, logging each one as it starts. */
function slowWrites(backing: Map<string, unknown>) {
  const inner = createMemoryAdapter(backing);
  const started: string[] = [];
  const waiting: (() => void)[] = [];
  const storage: SyncStorageAdapter = {
    ...inner,
    set: async (key, value) => {
      started.push(key);
      await new Promise<void>((r) => waiting.push(r));
      await inner.set(key, value);
    },
  };
  const release = async (): Promise<void> => {
    while (waiting.length > 0) {
      for (const go of waiting.splice(0)) go();
      await new Promise((r) => setTimeout(r, 0));
    }
  };
  return { storage, started, release };
}

describe('closing a record cache', () => {
  it('discards a queued write covered by both flush and close when writing stops', async () => {
    const backing = new Map<string, unknown>();
    const { storage, started, release } = slowWrites(backing);
    const cache = createRecordCache({ storage, prefix: 'p:' });
    cache.set('a', 1);
    const first = cache.flush();
    cache.set('b', 2);
    const second = cache.flush();
    const closing = cache.close();
    cache.stopWriting();
    await release();
    expect(await first).toBe(true);
    expect(await second).toBe(false);
    expect(await closing).toBe(false);
    expect(cache.pending('b')).toBe(false);
    expect(started).toEqual(['p:a']);
  });

  it.each(['flush', 'close'] as const)('sends no more of the batch %s sent once the adapter stops writing during it', async (call) => {
    const inner = createMemoryAdapter();
    const set = vi.fn((key: string, value: unknown) => {
      cache.stopWriting();
      return inner.set(key, value);
    });
    const cache: OwnedRecordCache = createRecordCache({ storage: { ...inner, set }, prefix: 'p:' });
    cache.set('a', 1);
    cache.set('b', 2);
    expect(await cache[call]()).toBe(false);
    expect(set.mock.calls).toEqual([['p:a', 1]]);
    expect(cache.pending('b')).toBe(false);
    expect(await cache.flush()).toBe(false);
  });

  it.each(['flush', 'close'] as const)('answers %s false after a stop drops a write still in its debounce', async (call) => {
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p:' });
    cache.set('a', 1);
    cache.stopWriting();
    expect(await cache[call]()).toBe(false);
    expect(backing.has('p:a')).toBe(false);
  });

  it('answers a flush false after a write on its way at the stop is rejected', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let reject = (_: Error): void => {};
    const set = vi.fn(() => new Promise<void>((_, no) => { reject = no; }));
    const cache = createRecordCache({ storage: { ...createMemoryAdapter(), set }, prefix: 'p:' });
    cache.set('a', 1);
    const sent = cache.flush();
    cache.stopWriting();
    reject(new Error('full'));
    expect(await sent).toBe(false);
    expect(await cache.flush()).toBe(false);
    expect(await cache.close()).toBe(false);
    warn.mockRestore();
  });

  it('still answers a flush true after a stop that dropped nothing', async () => {
    const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p:' });
    cache.set('a', 1);
    expect(await cache.flush()).toBe(true);
    cache.stopWriting();
    expect(await cache.flush()).toBe(true);
    expect(cache.pending('a')).toBe(false);
  });

  it('sends its closing batch at once when the page leaves while an earlier batch is on its way', async () => {
    const backing = new Map<string, unknown>();
    const { storage, started, release } = slowWrites(backing);
    const cache = createRecordCache({ storage, prefix: 'p:' });
    cache.set('a', 1);
    void cache.flush();
    cache.set('a', 2);
    const closing = cache.close();
    expect(started).toEqual(['p:a']);
    window.dispatchEvent(new Event('pagehide'));
    expect(started).toEqual(['p:a', 'p:a']);
    await release();
    expect(await closing).toBe(true);
    expect(backing.get('p:a')).toBe(2);
    window.dispatchEvent(new Event('pagehide'));
    expect(started).toEqual(['p:a', 'p:a']);
  });

  it('says a write storage rejects while it closes did not land', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const set = vi.fn(async () => { throw new Error('full'); });
    const cache = createRecordCache({ storage: { ...createMemoryAdapter(), set }, prefix: 'p:' });
    cache.set('a', 1);
    const flushing = cache.flush();
    const closing = cache.close();
    expect([await flushing, await closing]).toEqual([false, false]);
    expect(cache.pending('a')).toBe(true);
    expect(await cache.flush()).toBe(false);
    expect(set).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('sends no write made while it closes', async () => {
    const backing = new Map<string, unknown>();
    const { storage, release } = slowWrites(backing);
    const cache = createRecordCache({ storage, prefix: 'p:' });
    cache.set('a', 1);
    const closing = cache.close();
    cache.set('a', 2);
    await release();
    expect(await closing).toBe(false);
    expect(backing.get('p:a')).toBe(1);
    expect(cache.get('a')).toBe(2);
  });

  it('takes what is queued when it is called, behind a batch already on its way', async () => {
    const backing = new Map<string, unknown>();
    const { storage, started, release } = slowWrites(backing);
    const cache = createRecordCache({ storage, prefix: 'p:' });
    cache.set('a', 1);
    const flushing = cache.flush();
    cache.set('b', 2);
    const closing = cache.close();
    cache.set('c', 3);
    const flushedLate = cache.flush();
    await release();
    await flushing;
    expect(await closing).toBe(false);
    expect(await flushedLate).toBe(false);
    expect(started).toEqual(['p:a', 'p:b']);
    expect([...backing]).toEqual([
      ['p:a', 1],
      ['p:b', 2],
    ]);
  });

  it('sends no write the adapter makes from inside a closing write, and says one was lost', async () => {
    const inner = createMemoryAdapter();
    const cache: OwnedRecordCache = createRecordCache({
      storage: {
        ...inner,
        set: (key, value) => {
          cache.set('b', 1);
          return inner.set(key, value);
        },
      },
      prefix: 'p:',
    });
    cache.set('a', 1);
    expect(await cache.close()).toBe(false);
    expect(cache.get('b')).toBe(1);
    expect(cache.pending('b')).toBe(false);
  });

  it('answers a close made from inside a closing write', async () => {
    const backing = new Map<string, unknown>();
    const inner = createMemoryAdapter(backing);
    let again: Promise<boolean> | undefined;
    const cache: OwnedRecordCache = createRecordCache({
      storage: {
        ...inner,
        set: (key, value) => {
          again = cache.close();
          return inner.set(key, value);
        },
      },
      prefix: 'p:',
    });
    cache.set('a', 1);
    expect([await cache.close(), await again]).toEqual([true, true]);
    expect(backing.get('p:a')).toBe(1);
  });

  it.each([0, 1, 2, 3, 4, 5])('lands no first read once it is called, %i microtasks after the list answered', async (ticks) => {
    let list = (_records: [string, unknown][]): void => {};
    const cache = openRecordsSync({
      storage: {
        ...createMemoryAdapter(),
        list: () => new Promise<[string, unknown][]>((resolve) => (list = resolve)),
        listSync: () => { throw new Error('blocked'); },
      },
      prefix: 'p:',
      retryMs: false,
    });
    const reading = cache.read();
    const whenRead = vi.fn();
    void cache.whenRead().then(whenRead);
    list([['p:a', 1]]);
    for (let i = 0; i < ticks; i++) await Promise.resolve();
    const landed = cache.has('a');
    const closing = cache.close();
    expect(await reading).toBe(landed);
    await closing;
    expect(cache.has('a')).toBe(landed);
    expect(whenRead).toHaveBeenCalledTimes(landed ? 1 : 0);
  });

  it('leaves no send timer behind for a write made while it closes', async () => {
    vi.useFakeTimers();
    try {
      let open = (): void => {};
      const gate = new Promise<void>((r) => (open = r));
      const inner = createMemoryAdapter();
      const cache = createRecordCache({
        storage: { ...inner, set: async (key, value) => { await gate; await inner.set(key, value); } },
        prefix: 'p:',
      });
      cache.set('a', 1);
      const closing = cache.close();
      cache.set('b', 2);
      expect(vi.getTimerCount()).toBe(0);
      open();
      expect(await closing).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a closed record cache', () => {
  it('holds no write made after it closed, and its flush resolves false', async () => {
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p:' });
    expect(await cache.close()).toBe(true);
    cache.set('a', 1);
    cache.delete('a');
    expect(cache.pending('a')).toBe(false);
    expect(cache.get('a')).toBeUndefined();
    expect(await cache.flush()).toBe(false);
    expect(await cache.close()).toBe(false);
    expect(backing.size).toBe(0);
  });

  it.each(['delete', 'set'] as const)('says a %s of a record it never held was lost', async (how) => {
    const backing = new Map<string, unknown>([['p:a', 1]]);
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p:' });
    await cache.close();
    if (how === 'delete') cache.delete('a');
    else cache.set('a', undefined);
    expect(await cache.flush()).toBe(false);
    expect(await cache.close()).toBe(false);
  });
});
