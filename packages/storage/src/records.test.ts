import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from './memory';
import { createRecordCache, openRecords, openRecordsSync, type RecordChange } from './records';
import type { StorageAdapter } from './types';

const PREFIX = 'lk:t:';

/** Two tabs: each opens its own cache over one shared backing. */
async function twoTabs(backing = new Map<string, unknown>()) {
  const a = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
  const b = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
  return { a, b, backing };
}

/** Let queued microtasks — the memory adapter's notifications — run. */
const tick = () => vi.advanceTimersByTimeAsync(0);

describe('openRecords', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('holds every record under its prefix, by name', async () => {
    const backing = new Map<string, unknown>([
      ['lk:t:meta', { version: 4 }],
      ['lk:t:trial:a', { id: 'a' }],
      ['lk:other:meta', { version: 4 }],
    ]);
    const cache = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    expect(new Map(cache.entries())).toEqual(
      new Map<string, unknown>([
        ['meta', { version: 4 }],
        ['trial:a', { id: 'a' }],
      ]),
    );
    expect(cache.entries('trial:')).toEqual([['trial:a', { id: 'a' }]]);
  });

  it('opens empty and never writes while the read keeps failing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const set = vi.fn(async () => {});
    const broken: StorageAdapter = {
      get: async () => undefined,
      list: async () => {
        throw new Error('disk on fire');
      },
      set,
      delete: async () => {},
    };
    const cache = await openRecords({ storage: broken, prefix: PREFIX });
    expect(cache.writable).toBe(false);
    cache.set('meta', { version: 4 });
    await vi.advanceTimersByTimeAsync(5000);
    await cache.flush();
    expect(set).not.toHaveBeenCalled();
    expect(cache.get('meta')).toEqual({ version: 4 });
    warn.mockRestore();
  });
});

describe('writing', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('holds a write in memory at once and in storage after the debounce', async () => {
    const backing = new Map<string, unknown>();
    const cache = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    cache.set('layout', { a: 1 });
    expect(cache.get('layout')).toEqual({ a: 1 });
    await vi.advanceTimersByTimeAsync(299);
    expect(backing.has('lk:t:layout')).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(backing.get('lk:t:layout')).toEqual({ a: 1 });
  });

  it('writes under continuous change no later than the max wait', async () => {
    const backing = new Map<string, unknown>();
    const cache = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    for (let i = 0; i < 12; i++) {
      cache.set('layout', { i });
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(backing.get('lk:t:layout')).toBeDefined();
  });

  it('tells its own listeners about local writes and deletes', async () => {
    const cache = await openRecords({ storage: createMemoryAdapter(), prefix: PREFIX });
    const heard: RecordChange[] = [];
    cache.subscribe((c) => heard.push(...c));
    cache.set('value:lab:x', 1);
    cache.delete('value:lab:x');
    expect(heard).toEqual([
      { name: 'value:lab:x', value: 1, origin: 'local' },
      { name: 'value:lab:x', value: undefined, origin: 'local' },
    ]);
  });

  it('takes a write of undefined as a delete', async () => {
    const backing = new Map<string, unknown>([['lk:t:script', 'latin']]);
    const cache = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    cache.set('script', undefined);
    expect(cache.has('script')).toBe(false);
    expect(await cache.flush()).toBe(true);
    expect(backing.has('lk:t:script')).toBe(false);
  });

  it('deletes from storage', async () => {
    const backing = new Map<string, unknown>([['lk:t:save:s', { id: 's' }]]);
    const cache = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    cache.delete('save:s');
    await cache.flush();
    expect(backing.has('lk:t:save:s')).toBe(false);
  });

  it('keeps a failed write in memory, and writes it again on its next change', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const memory = createMemoryAdapter(backing);
    const flaky: StorageAdapter = {
      ...memory,
      set: vi.fn(memory.set).mockImplementationOnce(async () => {
        throw new Error('quota');
      }),
    };
    const cache = await openRecords({ storage: flaky, prefix: PREFIX });
    cache.set('layout', { v: 1 });
    await cache.flush();
    expect(warn).toHaveBeenCalled();
    expect(cache.get('layout')).toEqual({ v: 1 });
    expect(backing.has('lk:t:layout')).toBe(false);

    cache.set('layout', { v: 2 });
    await cache.flush();
    expect(backing.get('lk:t:layout')).toEqual({ v: 2 });
    warn.mockRestore();
  });

  it('sends a rejected write again on a backoff, doubling up to the cap', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const memory = createMemoryAdapter(backing);
    let down = true;
    const set = vi.fn(async (key: string, value: unknown) => {
      if (down) throw new Error('server restarting');
      await memory.set(key, value);
    });
    const cache = await openRecords({
      storage: { ...memory, set },
      prefix: PREFIX,
      retryMs: 1000,
      retryMaxMs: 3000,
    });
    cache.set('mode', 'light');
    expect(await cache.flush()).toBe(false);
    expect(set).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(set).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(set).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2000);
    expect(set).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(3000);
    expect(set).toHaveBeenCalledTimes(4);
    expect(warn).toHaveBeenCalledTimes(1);

    down = false;
    await vi.advanceTimersByTimeAsync(3000);
    expect(backing.get('lk:t:mode')).toBe('light');
    expect(await cache.flush()).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(set).toHaveBeenCalledTimes(5);
    warn.mockRestore();
  });

  it('sends a rejected delete again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>([['lk:t:save:s', 1]]);
    const memory = createMemoryAdapter(backing);
    const flaky: StorageAdapter = {
      ...memory,
      delete: vi.fn(memory.delete).mockImplementationOnce(async () => {
        throw new Error('server restarting');
      }),
    };
    const cache = await openRecords({ storage: flaky, prefix: PREFIX });
    cache.delete('save:s');
    expect(await cache.flush()).toBe(false);
    expect(backing.has('lk:t:save:s')).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(backing.has('lk:t:save:s')).toBe(false);
    warn.mockRestore();
  });

  it('keeps a newer write over a rejected one it would otherwise queue again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const memory = createMemoryAdapter(backing);
    let reject = (_: Error): void => {};
    const flaky: StorageAdapter = {
      ...memory,
      set: vi.fn(memory.set).mockImplementationOnce(
        () =>
          new Promise<void>((_, no) => {
            reject = no;
          }),
      ),
    };
    const cache = await openRecords({ storage: flaky, prefix: PREFIX });
    cache.set('layout', { v: 1 });
    const first = cache.flush();
    cache.set('layout', { v: 2 });
    reject(new Error('quota'));
    expect(await first).toBe(false);
    expect(await cache.flush()).toBe(true);
    expect(backing.get('lk:t:layout')).toEqual({ v: 2 });
    warn.mockRestore();
  });

  it('keeps a newer write that was flushed while the rejected one was on its way', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const memory = createMemoryAdapter(backing);
    let reject = (_: Error): void => {};
    const flaky: StorageAdapter = {
      ...memory,
      set: vi.fn(memory.set).mockImplementationOnce(
        () =>
          new Promise<void>((_, no) => {
            reject = no;
          }),
      ),
    };
    const cache = await openRecords({ storage: flaky, prefix: PREFIX });
    cache.set('layout', { v: 1 });
    const first = cache.flush();
    cache.set('layout', { v: 2 });
    const second = cache.flush();
    await tick();
    reject(new Error('quota'));
    expect(await first).toBe(false);
    await second;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(backing.get('lk:t:layout')).toEqual({ v: 2 });
    warn.mockRestore();
  });

  it('does not report a flush as landed while an earlier one is still on its way', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const memory = createMemoryAdapter(new Map());
    let reject = (_: Error): void => {};
    const flaky: StorageAdapter = {
      ...memory,
      set: () =>
        new Promise<void>((_, no) => {
          reject = no;
        }),
    };
    const cache = await openRecords({ storage: flaky, prefix: PREFIX, retryMs: false });
    cache.set('layout', { v: 1 });
    void cache.flush();
    let settled: boolean | null = null;
    void cache.flush().then((ok) => {
      settled = ok;
    });
    await tick();
    expect(settled).toBe(null);
    reject(new Error('quota'));
    await tick();
    reject(new Error('quota'));
    await tick();
    expect(settled).toBe(false);
    warn.mockRestore();
  });

  it('leaves a rejected write for the next flush with retrying off', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const memory = createMemoryAdapter(backing);
    const flaky: StorageAdapter = {
      ...memory,
      set: vi.fn(memory.set).mockImplementationOnce(async () => {
        throw new Error('quota');
      }),
    };
    const cache = await openRecords({ storage: flaky, prefix: PREFIX, retryMs: false });
    cache.set('layout', { v: 1 });
    expect(await cache.flush()).toBe(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(backing.has('lk:t:layout')).toBe(false);
    expect(await cache.flush()).toBe(true);
    expect(backing.get('lk:t:layout')).toEqual({ v: 1 });
    warn.mockRestore();
  });

  it('says which records a flush left pending', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const memory = createMemoryAdapter();
    const refusing: StorageAdapter = {
      ...memory,
      set: async (key, value) => {
        if (key.endsWith('big')) throw new Error('quota');
        await memory.set(key, value);
      },
    };
    const cache = await openRecords({ storage: refusing, prefix: PREFIX, retryMs: false });
    cache.set('big', 1);
    cache.set('small', 2);
    expect([cache.pending('big'), cache.pending('small')]).toEqual([true, true]);
    const flushed = cache.flush();
    expect(cache.pending('small')).toBe(true);
    expect(await flushed).toBe(false);
    expect([cache.pending('big'), cache.pending('small')]).toEqual([true, false]);
    warn.mockRestore();
  });

  it('stops sending a rejected write once closed, or once writing stops', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const set = vi.fn(async () => {
      throw new Error('quota');
    });
    const open = () => openRecords({ storage: { ...createMemoryAdapter(), set }, prefix: PREFIX });
    const closed = await open();
    closed.set('layout', 1);
    expect(await closed.close()).toBe(false);
    expect(await closed.close()).toBe(false);
    const stopped = await open();
    stopped.set('layout', 1);
    await stopped.flush();
    stopped.stopWriting();
    const calls = set.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(set).toHaveBeenCalledTimes(calls);
    warn.mockRestore();
  });

  it('holds no write once writing stops, and says the writes made after did not land', async () => {
    const cache = await openRecords({ storage: createMemoryAdapter(), prefix: PREFIX });
    cache.stopWriting();
    expect(await cache.flush()).toBe(true);
    cache.set('trial:a', 1);
    cache.delete('trial:a');
    expect(cache.has('trial:a')).toBe(false);
    expect(cache.pending('trial:a')).toBe(false);
    expect(await cache.flush()).toBe(false);
    expect(await cache.close()).toBe(false);
  });

  it('reports itself not writable once closed', async () => {
    const cache = await openRecords({ storage: createMemoryAdapter(), prefix: PREFIX });
    expect(cache.writable).toBe(true);
    await cache.close();
    expect(cache.writable).toBe(false);
  });

  it('stops listening for the page leaving once writing stops', async () => {
    const cache = await openRecords({ storage: createMemoryAdapter(), prefix: PREFIX });
    const removed = vi.spyOn(window, 'removeEventListener');
    cache.stopWriting();
    expect(removed.mock.calls.map(([type]) => type)).toContain('pagehide');
    removed.mockRestore();
  });

  it('sends queued writes when the page hides', async () => {
    const backing = new Map<string, unknown>();
    const cache = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    cache.set('layout', { a: 1 });
    window.dispatchEvent(new Event('pagehide'));
    await tick();
    expect(backing.get('lk:t:layout')).toEqual({ a: 1 });
    await cache.close();
  });

  it('sends a write made while a batch is on its way at once when the page hides', async () => {
    let release = (): void => {};
    const gate = new Promise<void>((r) => (release = r));
    const inner = createMemoryAdapter();
    // The first write lands in storage at once but reports back late, as a slow IndexedDB transaction does.
    const set = vi.fn(async (key: string, value: unknown) => {
      await inner.set(key, value);
      if (value === 1) await gate;
    });
    const cache = await openRecords({ storage: { ...inner, set }, prefix: PREFIX });
    cache.set('x', 1);
    const first = cache.flush();
    cache.set('x', 2);
    window.dispatchEvent(new Event('pagehide'));
    expect(set.mock.calls.map(([, v]) => v)).toEqual([1, 2]);
    release();
    await first;
    await tick();
    expect(await inner.get('lk:t:x')).toBe(2);
    expect(cache.pending('x')).toBe(false);
    await cache.close();
  });

  it('does not send again an older write that fails beside a newer one sent when the page hides', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let reject = (): void => {};
    const inner = createMemoryAdapter();
    const set = vi.fn(async (key: string, value: unknown) => {
      if (value === 1) return new Promise<void>((_, r) => (reject = () => r(new Error('quota'))));
      await inner.set(key, value);
    });
    const cache = await openRecords({ storage: { ...inner, set }, prefix: PREFIX });
    cache.set('x', 1);
    const first = cache.flush();
    cache.set('x', 2);
    window.dispatchEvent(new Event('pagehide'));
    await tick();
    reject();
    await first;
    await vi.advanceTimersByTimeAsync(5000);
    expect(set.mock.calls.map(([, v]) => v)).toEqual([1, 2]);
    expect(cache.pending('x')).toBe(false);
    await cache.close();
    warn.mockRestore();
  });

  it('sends queued writes on close, and none after', async () => {
    const backing = new Map<string, unknown>();
    const cache = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    cache.set('layout', { a: 1 });
    expect(await cache.close()).toBe(true);
    expect(backing.get('lk:t:layout')).toEqual({ a: 1 });
    cache.set('layout', { a: 2 });
    await vi.advanceTimersByTimeAsync(5000);
    expect(backing.get('lk:t:layout')).toEqual({ a: 1 });
    expect(await cache.flush()).toBe(false);
    expect(backing.get('lk:t:layout')).toEqual({ a: 1 });
  });

  it('sends only what was queued when close was called, and reads as not writable from then', async () => {
    const backing = new Map<string, unknown>();
    const cache = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    cache.set('layout', { a: 1 });
    const closing = cache.close();
    expect(cache.writable).toBe(false);
    cache.set('layout', { a: 2 });
    expect(await closing).toBe(false);
    expect(cache.get('layout')).toEqual({ a: 2 });
    expect(backing.get('lk:t:layout')).toEqual({ a: 1 });
  });

  it('seeds records without writing them', async () => {
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    cache.seed([['meta', { version: 4 }]]);
    await cache.flush();
    expect(cache.get('meta')).toEqual({ version: 4 });
    expect(backing.size).toBe(0);
  });

  it('resolves flush true when every write lands, or nothing was queued', async () => {
    const cache = await openRecords({ storage: createMemoryAdapter(), prefix: PREFIX });
    expect(await cache.flush()).toBe(true);
    cache.set('layout', { a: 1 });
    cache.delete('layout');
    cache.set('other', 1);
    expect(await cache.flush()).toBe(true);
  });

  it('resolves flush false when it cannot write and writes were queued', async () => {
    const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: PREFIX, writable: false });
    expect(await cache.flush()).toBe(true);
    cache.set('layout', { a: 1 });
    expect(await cache.flush()).toBe(false);
  });
});

describe('two writers', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("applies another writer's change and reports it as remote", async () => {
    const { a, b } = await twoTabs();
    const heard: RecordChange[] = [];
    b.subscribe((c) => heard.push(...c));
    a.set('trial:x', { id: 'x', n: 1 });
    await a.flush();
    await tick();
    expect(b.get('trial:x')).toEqual({ id: 'x', n: 1 });
    expect(heard).toEqual([{ name: 'trial:x', value: { id: 'x', n: 1 }, origin: 'remote' }]);
  });

  it('keeps edits to different records from both writers', async () => {
    const { a, b, backing } = await twoTabs();
    a.set('trial:one', { n: 'a' });
    b.set('trial:two', { n: 'b' });
    await Promise.all([a.flush(), b.flush()]);
    await tick();
    expect(backing.get('lk:t:trial:one')).toEqual({ n: 'a' });
    expect(backing.get('lk:t:trial:two')).toEqual({ n: 'b' });
    expect(a.get('trial:two')).toEqual({ n: 'b' });
    expect(b.get('trial:one')).toEqual({ n: 'a' });
  });

  it('lets a queued local write beat an incoming one, and land as the newest', async () => {
    const { a, b, backing } = await twoTabs();
    b.set('trial:x', { from: 'b' });
    a.set('trial:x', { from: 'a' });
    await a.flush();
    await tick();
    expect(b.get('trial:x')).toEqual({ from: 'b' });
    await b.flush();
    await tick();
    expect(backing.get('lk:t:trial:x')).toEqual({ from: 'b' });
    expect(a.get('trial:x')).toEqual({ from: 'b' });
  });

  it('keeps its own write over a change that lands while that write is on its way', async () => {
    const backing = new Map<string, unknown>();
    const memory = createMemoryAdapter(backing);
    let release = (): void => {};
    const slow: StorageAdapter = {
      ...memory,
      set: async (key, value) => {
        await new Promise<void>((yes) => {
          release = yes;
        });
        await memory.set(key, value);
      },
    };
    const a = await openRecords({ storage: slow, prefix: PREFIX });
    const b = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    const overruled: [string, unknown][] = [];
    a.onOverruled((changes) => overruled.push(...changes));
    a.set('mode', 'light');
    const sending = a.flush();
    b.set('mode', 'auto');
    await b.flush();
    await tick();
    expect(a.get('mode')).toBe('light');
    expect(overruled).toEqual([['mode', 'auto']]);
    release();
    await sending;
    await tick();
    expect(backing.get('lk:t:mode')).toBe('light');
    expect(b.get('mode')).toBe('light');

    b.set('mode', 'dark');
    await b.flush();
    await tick();
    expect(a.get('mode')).toBe('dark');
  });

  it('runs every change listener past one that throws, and does not throw into the setter', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const cache = await openRecords({ storage: createMemoryAdapter(), prefix: PREFIX });
    const after = vi.fn();
    cache.subscribe(() => { throw new Error('boom'); });
    cache.subscribe(after);
    expect(() => cache.set('mode', 'light')).not.toThrow();
    expect(after).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('runs every overruled listener past one that throws, and still applies the change', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const memory = createMemoryAdapter(backing);
    const slow: StorageAdapter = { ...memory, set: () => new Promise<void>(() => {}) };
    const a = await openRecords({ storage: slow, prefix: PREFIX });
    const b = await openRecords({ storage: createMemoryAdapter(backing), prefix: PREFIX });
    const after = vi.fn();
    const changed = vi.fn();
    a.onOverruled(() => { throw new Error('boom'); });
    a.onOverruled(after);
    a.set('mode', 'light');
    void a.flush();
    a.subscribe(changed);
    b.set('mode', 'auto');
    b.set('other', 1);
    await b.flush();
    await tick();
    expect(after).toHaveBeenCalledWith([['mode', 'auto']]);
    expect(changed).toHaveBeenCalled();
    expect(a.get('other')).toBe(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("propagates another writer's delete", async () => {
    const backing = new Map<string, unknown>([['lk:t:trial:x', { id: 'x' }]]);
    const { a, b } = await twoTabs(backing);
    a.delete('trial:x');
    await a.flush();
    await tick();
    expect(b.has('trial:x')).toBe(false);
  });

  it('stops hearing other writers once closed', async () => {
    const { a, b } = await twoTabs();
    await b.close();
    a.set('trial:x', { id: 'x' });
    await a.flush();
    await tick();
    expect(b.has('trial:x')).toBe(false);
  });

  it('keeps a change that lands between the read and the subscription', async () => {
    const backing = new Map<string, unknown>();
    const writer = createMemoryAdapter(backing);
    const reader = createMemoryAdapter(backing);
    const slowList: StorageAdapter = {
      ...reader,
      list: async (prefix) => {
        const listed = await reader.list(prefix);
        await writer.set('lk:t:trial:late', { id: 'late' });
        await Promise.resolve();
        return listed;
      },
    };
    const cache = await openRecords({ storage: slowList, prefix: PREFIX });
    await tick();
    expect(cache.get('trial:late')).toEqual({ id: 'late' });
  });
});

describe('openRecordsSync', () => {
  it('holds every record under the prefix, names stripped, with no await', async () => {
    const backing = new Map<string, unknown>([['p.a', 1], ['p.b', 2], ['q.c', 3]]);
    const cache = openRecordsSync({ storage: createMemoryAdapter(backing), prefix: 'p.' });
    expect(cache.writable).toBe(true);
    expect(cache.entries().sort()).toEqual([['a', 1], ['b', 2]]);
    await cache.close();
  });

  it('opens empty and read-only when the synchronous read throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = {
      ...createMemoryAdapter(),
      listSync: () => {
        throw new Error('no');
      },
    };
    const cache = openRecordsSync({ storage, prefix: 'p.' });
    expect(cache.writable).toBe(false);
    expect(cache.entries()).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[storage]'), expect.any(Error));
    await cache.close();
    warn.mockRestore();
  });

  it('writes through to the adapter', async () => {
    const backing = new Map<string, unknown>();
    const cache = openRecordsSync({ storage: createMemoryAdapter(backing), prefix: 'p.' });
    cache.set('a', 5);
    await cache.flush();
    expect(backing.get('p.a')).toBe(5);
    await cache.close();
  });
});

/** An adapter over `backing` whose first `failures` lists fail. */
function awayAtFirst(backing: Map<string, unknown>, failures = 1) {
  const memory = createMemoryAdapter(backing);
  let left = failures;
  const fail = () => {
    if (left-- > 0) throw new Error('server away');
  };
  const list = vi.fn(async (prefix: string) => {
    fail();
    return memory.list(prefix);
  });
  const listSync = vi.fn((prefix: string) => {
    fail();
    return memory.listSync(prefix);
  });
  return { storage: { ...memory, list, listSync }, list, listSync };
}

describe('a first read that fails', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.useFakeTimers();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    warn.mockRestore();
  });

  it('is tried again, and what lands is held, reported as remote, and writable', async () => {
    const backing = new Map<string, unknown>([['lk:t:a', 1], ['lk:t:b', 2]]);
    const { storage } = awayAtFirst(backing);
    const cache = await openRecords({ storage, prefix: PREFIX });
    expect(cache.writable).toBe(false);
    expect(cache.entries()).toEqual([]);
    const heard: RecordChange[][] = [];
    cache.subscribe((c) => heard.push(c));

    await vi.advanceTimersByTimeAsync(1000);
    expect(cache.writable).toBe(true);
    expect(cache.get('a')).toBe(1);
    expect(heard).toEqual([
      [
        { name: 'a', value: 1, origin: 'remote' },
        { name: 'b', value: 2, origin: 'remote' },
      ],
    ]);

    cache.set('c', 3);
    await cache.flush();
    expect(backing.get('lk:t:c')).toBe(3);
    await createMemoryAdapter(backing).set('lk:t:d', 4);
    await tick();
    expect(cache.get('d')).toBe(4);
    await cache.close();
  });

  it('recovers a cache opened synchronously', async () => {
    const backing = new Map<string, unknown>([['lk:t:a', 1]]);
    const { storage } = awayAtFirst(backing);
    const cache = openRecordsSync({ storage, prefix: PREFIX });
    expect(cache.writable).toBe(false);
    const heard: RecordChange[] = [];
    cache.subscribe((c) => heard.push(...c));
    await vi.advanceTimersByTimeAsync(1000);
    expect(cache.writable).toBe(true);
    expect(heard).toEqual([{ name: 'a', value: 1, origin: 'remote' }]);
    await createMemoryAdapter(backing).set('lk:t:d', 4);
    await tick();
    expect(cache.get('d')).toBe(4);
    await cache.close();
  });

  it('backs off, doubling up to the cap', async () => {
    const { storage, list } = awayAtFirst(new Map(), Infinity);
    const cache = await openRecords({ storage, prefix: PREFIX, retryMs: 100, retryMaxMs: 400 });
    const callsAt = async (ms: number) => {
      await vi.advanceTimersByTimeAsync(ms - Date.now());
      return list.mock.calls.length;
    };
    vi.setSystemTime(0);
    expect(await callsAt(99)).toBe(1);
    expect(await callsAt(100)).toBe(2);
    expect(await callsAt(299)).toBe(2);
    expect(await callsAt(300)).toBe(3);
    expect(await callsAt(700)).toBe(4);
    expect(await callsAt(1099)).toBe(4);
    expect(await callsAt(1100)).toBe(5);
    expect(warn).toHaveBeenCalledTimes(1);
    await cache.close();
  });

  it('lets writes made meanwhile win over what lands, and sends them', async () => {
    const backing = new Map<string, unknown>([['lk:t:a', 1], ['lk:t:b', 2], ['lk:t:gone', 9]]);
    const { storage } = awayAtFirst(backing);
    const cache = await openRecords({ storage, prefix: PREFIX });
    const heard: RecordChange[] = [];
    cache.subscribe((c) => heard.push(...c));
    cache.set('a', 'mine');
    cache.delete('gone');
    await vi.advanceTimersByTimeAsync(999);
    expect(backing.get('lk:t:a')).toBe(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(cache.get('a')).toBe('mine');
    expect(cache.has('gone')).toBe(false);
    expect(heard).toEqual([
      { name: 'a', value: 'mine', origin: 'local' },
      { name: 'gone', value: undefined, origin: 'local' },
      { name: 'b', value: 2, origin: 'remote' },
    ]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(backing.get('lk:t:a')).toBe('mine');
    expect(backing.has('lk:t:gone')).toBe(false);
    expect(backing.get('lk:t:b')).toBe(2);
    await cache.close();
  });

  it('says when the read has landed, at once for a cache that opened read', async () => {
    const { storage } = awayAtFirst(new Map());
    const cache = await openRecords({ storage, prefix: PREFIX });
    let landed = false;
    void cache.whenRead().then(() => {
      landed = true;
    });
    await tick();
    expect(landed).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(landed).toBe(true);
    expect(cache.writable).toBe(true);

    let ready = false;
    const read = await openRecords({ storage: createMemoryAdapter(), prefix: PREFIX });
    void read.whenRead().then(() => {
      ready = true;
    });
    await tick();
    expect(ready).toBe(true);
  });

  it('stays read-only once its opener stops writing', async () => {
    const backing = new Map<string, unknown>([['lk:t:a', 1]]);
    const { storage, list } = awayAtFirst(backing);
    const cache = await openRecords({ storage, prefix: PREFIX });
    cache.stopWriting();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await cache.read()).toBe(false);
    expect(list).toHaveBeenCalledTimes(1);
    expect(cache.writable).toBe(false);
    cache.set('c', 3);
    await vi.advanceTimersByTimeAsync(5000);
    expect(backing.has('lk:t:c')).toBe(false);
  });

  it('stays read-only when a listener stops writing over what landed', async () => {
    const backing = new Map<string, unknown>([['lk:t:a', 1]]);
    const { storage } = awayAtFirst(backing);
    const cache = await openRecords({ storage, prefix: PREFIX });
    cache.set('c', 3);
    cache.subscribe((changes) => {
      if (changes.some((c) => c.origin === 'remote')) cache.stopWriting();
    });
    await vi.advanceTimersByTimeAsync(5000);
    expect(cache.get('a')).toBe(1);
    expect(cache.writable).toBe(false);
    expect(backing.has('lk:t:c')).toBe(false);
  });

  it('stops trying once closed', async () => {
    const { storage, list } = awayAtFirst(new Map(), Infinity);
    const cache = await openRecords({ storage, prefix: PREFIX });
    await cache.close();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('does not try again with retrying off, until asked to read', async () => {
    const backing = new Map<string, unknown>([['lk:t:a', 1]]);
    const { storage, list } = awayAtFirst(backing, 2);
    const cache = await openRecords({ storage, prefix: PREFIX, retryMs: false });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(list).toHaveBeenCalledTimes(1);
    expect(cache.writable).toBe(false);

    expect(await cache.read()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    expect(await cache.read()).toBe(true);
    expect(cache.writable).toBe(true);
    expect(cache.get('a')).toBe(1);
    await cache.close();
  });

  it('reads at once when asked, ahead of the backoff', async () => {
    const backing = new Map<string, unknown>([['lk:t:a', 1]]);
    const { storage } = awayAtFirst(backing);
    const cache = await openRecords({ storage, prefix: PREFIX });
    expect(await cache.read()).toBe(true);
    expect(cache.get('a')).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
    await cache.close();
  });
});

describe('a change heard after this cache wrote the record', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** A memory adapter whose notifications arrive `ms` late, as a busy tab's `storage` events can. */
  const late = (backing: Map<string, unknown>, ms: number): StorageAdapter => {
    const inner = createMemoryAdapter(backing);
    return {
      ...inner,
      subscribe: (prefix, on) => inner.subscribe!(prefix, (changes) => void setTimeout(() => on(changes), ms)),
    };
  };

  it('keeps its own later write when an earlier writer is heard late', async () => {
    const backing = new Map<string, unknown>();
    const a = await openRecords({ storage: late(backing, 50), prefix: PREFIX });
    const b = await openRecords({ storage: late(backing, 50), prefix: PREFIX });
    a.set('x', 1);
    await a.flush();
    b.set('x', 2);
    await b.flush();
    expect(backing.get('lk:t:x')).toBe(2);
    await vi.advanceTimersByTimeAsync(100);
    expect(b.get('x')).toBe(2);
    expect(a.get('x')).toBe(2);
    await a.close();
    await b.close();
  });
});
