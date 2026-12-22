import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFirstRead } from './firstRead';
import { createMemoryAdapter } from './memory';
import { createRecordCache, openRecords, openRecordsSync } from './records';
import type { StorageChange, SyncStorageAdapter } from './types';
import { localStorageAdapter } from './webStorage';

/** A memory adapter whose first `blocked` calls to `subscribe` and `listSync` throw, as a blocked substrate does. */
function blockedAtFirst(backing: Map<string, unknown>, blocked: number): SyncStorageAdapter {
  const inner = createMemoryAdapter(backing);
  let subscribes = 0;
  let lists = 0;
  return {
    ...inner,
    listSync: (prefix) => {
      if (lists++ < blocked) throw new DOMException('blocked', 'SecurityError');
      return inner.listSync(prefix);
    },
    subscribe: (prefix, on) => {
      if (subscribes++ < blocked) throw new DOMException('blocked', 'SecurityError');
      return inner.subscribe!(prefix, on);
    },
  };
}

describe('a first read whose subscribe throws', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('opens the cache empty and read-only, and reads it on a later try', async () => {
    const cache = await openRecords({ storage: blockedAtFirst(new Map([['p:a', 1]]), 1), prefix: 'p:' });
    expect(cache.writable).toBe(false);
    expect(cache.entries()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(cache.writable).toBe(true);
    expect(cache.get('a')).toBe(1);
    await cache.close();
  });

  it('keeps retrying a cache opened synchronously', async () => {
    const cache = openRecordsSync({ storage: blockedAtFirst(new Map([['p:a', 1]]), 1), prefix: 'p:' });
    expect(cache.writable).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(cache.writable).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(cache.get('a')).toBe(1);
    await cache.close();
  });
});

describe('localStorageAdapter where the browser refuses site data', () => {
  afterEach(() => vi.restoreAllMocks());

  it('subscribes without throwing, and a cache over it opens empty and read-only', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const stop = localStorageAdapter.subscribe!('p:', () => {});
    stop();
    const made = createRecordCache({ storage: localStorageAdapter, prefix: 'p:', retryMs: false });
    await made.close();
    const cache = await openRecords({ storage: localStorageAdapter, prefix: 'p:', retryMs: false });
    expect(cache.writable).toBe(false);
    await cache.close();
  });
});

describe('a first read landing on a seeded cache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('reports only the records storage holds differently', async () => {
    const backing = new Map<string, unknown>([
      ['p:a', { n: 1 }],
      ['p:b', 2],
    ]);
    const cache = openRecordsSync({ storage: blockedAtFirst(backing, 1), prefix: 'p:' });
    cache.seed([
      ['a', { n: 1 }],
      ['b', 1],
    ]);
    const heard: string[] = [];
    cache.subscribe((changes) => heard.push(...changes.map((c) => c.name)));
    await vi.advanceTimersByTimeAsync(3000);
    expect(cache.writable).toBe(true);
    expect(heard).toEqual(['b']);
  });
});

describe('a first read over a memory adapter', () => {
  it('hears a peer write that lands after listing, before the read hands over to its lasting listener', async () => {
    const backing = new Map<string, unknown>();
    const peer = createMemoryAdapter(backing);
    const opening = openRecords({ storage: createMemoryAdapter(backing), prefix: 'p:' });
    void peer.set('p:x', 1);
    const cache = await opening;
    await new Promise((r) => setTimeout(r, 0));
    expect(cache.get('x')).toBe(1);
    await cache.close();
  });
});

/** A memory adapter whose `listSync` throws and whose `list` never answers, counting its live subscriptions. */
function stalledList(backing: Map<string, unknown>) {
  const inner = createMemoryAdapter(backing);
  let live = 0;
  const storage: SyncStorageAdapter = {
    ...inner,
    listSync: () => {
      throw new DOMException('blocked', 'SecurityError');
    },
    list: () => new Promise(() => {}),
    subscribe: (prefix, on) => {
      live++;
      const stop = inner.subscribe!(prefix, on);
      return () => {
        live--;
        stop();
      };
    },
  };
  return { storage, live: () => live };
}

describe('a first read stalled in its list', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('stops hearing other writers when the cache closes', async () => {
    const { storage, live } = stalledList(new Map());
    const cache = openRecordsSync({ storage, prefix: 'p:' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(live()).toBe(1);
    await cache.close();
    expect(live()).toBe(0);
  });

  it('stops hearing other writers when the cache stops writing', async () => {
    const { storage, live } = stalledList(new Map());
    const cache = openRecordsSync({ storage, prefix: 'p:' });
    await vi.advanceTimersByTimeAsync(1000);
    cache.stopWriting();
    expect(live()).toBe(0);
  });
});

describe('a first read whose lasting subscription throws', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('stays unread, ends its temporary listener, and lands on a later try', async () => {
    const inner = createMemoryAdapter(new Map([['p:a', 1]]));
    let calls = 0;
    let live = 0;
    const storage: SyncStorageAdapter = {
      ...inner,
      subscribe: (prefix, on) => {
        if (++calls === 2) throw new Error('one subscription at a time');
        live++;
        const stop = inner.subscribe!(prefix, on);
        return () => {
          live--;
          stop();
        };
      },
    };
    const cache = await openRecords({ storage, prefix: 'p:' });
    expect(cache.writable).toBe(false);
    expect(live).toBe(0);
    expect(await cache.read()).toBe(true);
    expect(cache.get('a')).toBe(1);
    expect(live).toBe(1);
    await cache.close();
  });
});

describe('a change heard while the first read lists', () => {
  it('is read back from storage, so a newer write the list saw stands', async () => {
    const backing = new Map<string, unknown>();
    const inner = createMemoryAdapter(backing);
    let release = (): void => {};
    const gate = new Promise<void>((r) => (release = r));
    const storage: SyncStorageAdapter = {
      ...inner,
      list: async (prefix) => {
        await gate;
        return inner.list(prefix);
      },
    };
    const opening = openRecords({ storage, prefix: 'p:' });
    await createMemoryAdapter(backing).set('p:x', 1);
    await new Promise((r) => setTimeout(r, 0));
    // Another caller on the cache's own adapter, whose notification the adapter keeps from it.
    await storage.set('p:x', 2);
    release();
    const cache = await opening;
    expect(cache.get('x')).toBe(2);
    await cache.close();
  });
});

it('keeps the latest notice per key when the first read hands over to the live listener', async () => {
  let notify = (_changes: StorageChange[]): void => {};
  const take = vi.fn();
  const first = createFirstRead({
    storage: {
      ...createMemoryAdapter(new Map()),
      subscribe: (_, listener) => {
        notify = listener;
        return () => {};
      },
    },
    prefix: 'p:',
    startUnread: true,
    retryMs: false,
    retryMaxMs: 1000,
    live: () => true,
    listen: () => notify([['p:x', 1], ['p:y', 2], ['p:x', undefined]]),
    take,
  });
  expect(await first.read()).toBe(true);
  expect(take).toHaveBeenCalledWith([['p:x', undefined], ['p:y', 2]]);
});
