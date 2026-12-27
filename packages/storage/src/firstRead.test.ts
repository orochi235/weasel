import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from './memory';
import { createRecordCache, openRecords, openRecordsSync } from './records';
import type { StorageAdapter, StorageChange, SyncStorageAdapter } from './types';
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

  it('opens a cache synchronously where only the subscription fails, and reads it on a later try', async () => {
    const inner = createMemoryAdapter(new Map([['p:a', 1]]));
    const subscribe = vi.fn(inner.subscribe!).mockImplementationOnce(() => {
      throw new Error('no transport');
    });
    const cache = openRecordsSync({ storage: { ...inner, subscribe }, prefix: 'p:' });
    expect(cache.writable).toBe(false);
    expect(cache.entries()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(cache.writable).toBe(true);
    expect(cache.get('a')).toBe(1);
    await cache.close();
  });

  it('keeps retrying a cache opened synchronously', async () => {
    const cache = openRecordsSync({ storage: blockedAtFirst(new Map([['p:a', 1]]), 2), prefix: 'p:' });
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

describe('the subscription of a first read', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('ends with a read that fails, and is the only one a read that lands keeps', async () => {
    const inner = createMemoryAdapter(new Map([['p:a', 1]]));
    let calls = 0;
    let live = 0;
    const storage: StorageAdapter = {
      ...inner,
      list: vi.fn(inner.list).mockRejectedValueOnce(new Error('blocked')),
      subscribe: (prefix, on) => {
        calls++;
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
    expect([calls, live]).toEqual([2, 1]);
    await cache.close();
    expect(live).toBe(0);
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

/** Storage holding `p:x`. `notify` hands a change to whoever listens now, and returns its delivery, which reaches
 *  only those still listening by then, as IndexedDB's does once it has read an announcement back. */
function noticed(value: unknown) {
  const backing = new Map<string, unknown>([['p:x', value]]);
  const listeners = new Set<(changes: StorageChange[]) => void>();
  const storage: StorageAdapter = {
    ...createMemoryAdapter(backing),
    subscribe: (_, on) => {
      const mine = (changes: StorageChange[]): void => on(changes);
      listeners.add(mine);
      return () => listeners.delete(mine);
    },
  };
  const notify = (heard: unknown): (() => void) => {
    const hearing = [...listeners];
    return () => {
      for (const on of hearing) if (listeners.has(on)) on([['p:x', heard]]);
    };
  };
  return { backing, storage, notify };
}

describe('a change heard as the first read lands', () => {
  it('is taken when its notice was still being read back while the records were listed', async () => {
    const { backing, storage, notify } = noticed(1);
    const { list } = storage;
    let announce = (): void => {};
    storage.list = async (prefix) => {
      const listed = await list(prefix);
      backing.set('p:x', 2);
      announce = notify(2);
      return listed;
    };
    const cache = await openRecords({ storage, prefix: 'p:' });
    announce();
    expect(cache.get('x')).toBe(2);
    await cache.close();
  });

  it('is read back from storage rather than taken over a newer value the read returned', async () => {
    const { backing, storage, notify } = noticed(0);
    const { list } = storage;
    storage.list = (prefix) => {
      notify(0)();
      return list(prefix);
    };
    // Every read of the record while opening hears another change to it, older than what it returns.
    let reads = 0;
    storage.get = async () => {
      if (reads < 3) {
        notify(reads++)();
        backing.set('p:x', reads);
      }
      return backing.get('p:x');
    };
    const cache = await openRecords({ storage, prefix: 'p:' });
    await new Promise((r) => setTimeout(r, 0));
    expect(cache.get('x')).toBe(3);
    await cache.close();
  });
});

describe('a cache over storage that does not exist here', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('opened synchronously over a missing localStorage, leaves no timer to read again', async () => {
    vi.stubGlobal('localStorage', undefined);
    const cache = openRecordsSync({ storage: localStorageAdapter, prefix: 'p:' });
    expect(cache.writable).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    // An explicit read still tries.
    expect(await cache.read()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    await cache.close();
  });

  it('opened over a missing indexedDB, leaves no timer to read again', async () => {
    const { createIndexedDbAdapter } = await import('./indexedDb');
    vi.stubGlobal('indexedDB', undefined);
    const cache = await openRecords({ storage: createIndexedDbAdapter({ database: 'absent' }), prefix: 'p:' });
    expect(cache.writable).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    await cache.close();
  });

  it('leaves no timer to send a rejected write again, and sends it at the next flush', async () => {
    const cache = createRecordCache({ storage: localStorageAdapter, prefix: 'p:' });
    vi.stubGlobal('localStorage', undefined);
    cache.set('a', 1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(cache.pending('a')).toBe(true);
    // Only the written name's own forgetting is left, which a retry would have outlived.
    await vi.advanceTimersByTimeAsync(60_000);
    expect(vi.getTimerCount()).toBe(0);
    vi.unstubAllGlobals();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(localStorage.getItem('p:a')).toBeNull();
    expect(await cache.flush()).toBe(true);
    expect(localStorage.getItem('p:a')).toBe('1');
    localStorage.removeItem('p:a');
    await cache.close();
  });

  it('still retries a store that exists and refused the read', async () => {
    const cache = openRecordsSync({ storage: blockedAtFirst(new Map(), 1), prefix: 'p:' });
    expect(vi.getTimerCount()).toBe(1);
    await cache.close();
  });
});

it('starts no read once a listener told of the first read stops the cache', async () => {
  let notify = (_: StorageChange[]): void => {};
  const inner = createMemoryAdapter(new Map([['p:a', 1]]));
  // Changed again during every read, so the key is still to be read back when the first read lands.
  const get = vi.fn(async (key: string) => {
    notify([[key, 1]]);
    return inner.get(key);
  });
  const storage: SyncStorageAdapter = {
    ...inner,
    get,
    listSync: () => {
      throw new Error('busy');
    },
    list: async (prefix) => {
      notify([['p:a', 1]]);
      return inner.list(prefix);
    },
    subscribe: (_, on) => {
      notify = on;
      return () => {};
    },
  };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const cache = openRecordsSync({ storage, prefix: 'p:', retryMs: false });
  let readsAtStop = 0;
  cache.subscribe(() => {
    cache.stopWriting();
    readsAtStop = get.mock.calls.length;
  });
  expect(await cache.read()).toBe(true);
  expect(readsAtStop).toBe(3);
  expect(get).toHaveBeenCalledTimes(3);
  warn.mockRestore();
});

describe('an edit to part of a record made before the first read lands', () => {
  const add = (field: string, value: number) => ({
    key: field,
    onto: (records: ReadonlyMap<string, unknown>) => ({ ...(records.get('a') as object), [field]: value }),
  });
  const open = async () => {
    const backing = new Map<string, unknown>([['p:a', { x: 1, y: 2 }]]);
    const cache = await openRecords({ storage: blockedAtFirst(backing, 1), prefix: 'p:' });
    return { backing, cache };
  };
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('is made again on the record the read finds, and heard once', async () => {
    const { backing, cache } = await open();
    cache.edit('a', { x: 5 }, add('x', 5));
    cache.edit('a', { x: 5, z: 3 }, add('z', 3));
    expect(cache.get('a')).toEqual({ x: 5, z: 3 });
    const heard = vi.fn();
    cache.subscribe(heard);
    await cache.read();
    expect(heard.mock.calls).toEqual([[[{ name: 'a', value: { x: 5, y: 2, z: 3 }, origin: 'remote' }]]]);
    expect(await cache.flush()).toBe(true);
    expect(backing.get('p:a')).toEqual({ x: 5, y: 2, z: 3 });
    cache.edit('a', { x: 0 }, add('x', 0));
    expect(cache.get('a')).toEqual({ x: 0 });
    await cache.close();
  });

  it('is dropped by a set or a delete of the record', async () => {
    const { backing, cache } = await open();
    cache.edit('a', { x: 5 }, add('x', 5));
    cache.set('a', { w: 1 });
    await cache.read();
    await cache.close();
    expect(backing.get('p:a')).toEqual({ w: 1 });
  });
});
