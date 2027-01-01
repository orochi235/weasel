import { act, renderHook } from '@testing-library/react';
import { createMemoryAdapter, type SyncStorageAdapter } from '@weasel-js/storage';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { usePrefsStore } from './react';
import { recordValue } from './stamp';

const SCHEMA = {
  name: 'Test',
  children: {
    density: { kind: 'number', name: 'Density', description: '', default: 72, min: 4, max: 288 },
  },
} satisfies PrefGroup;

/** A memory adapter that counts the stores over it: every open lists once,
 *  and a store holds one subscription from its open until its close. */
const counted = (backing = new Map<string, unknown>()) => {
  const inner = createMemoryAdapter(backing);
  const seen = { opens: 0, live: 0 };
  const storage: SyncStorageAdapter = {
    ...inner,
    listSync: (prefix) => {
      seen.opens++;
      return inner.listSync(prefix);
    },
    subscribe: (prefix, on) => {
      seen.live++;
      const stop = inner.subscribe!(prefix, on);
      return () => {
        seen.live--;
        stop();
      };
    },
  };
  return { storage, seen, backing };
};

/** The close waits a microtask for a remount, then flushes before it lets go. */
const settle = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});

describe('usePrefsStore', () => {
  it('has values on the first render', () => {
    const { storage } = counted(new Map([['p.density', 20]]));
    const first: number[] = [];
    renderHook(() => {
      const store = usePrefsStore(SCHEMA, { storage, prefix: 'p.' });
      first.push(store.get('density'));
    });
    expect(first[0]).toBe(20);
  });

  it('keeps one store across renders that pass a new options object', () => {
    const { storage, seen } = counted();
    const { result, rerender } = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    const store = result.current;
    rerender();
    expect(result.current).toBe(store);
    expect(seen).toEqual({ opens: 1, live: 1 });
  });

  it('opens one store under StrictMode, persists a set made after mount, and closes on unmount', async () => {
    const { storage, seen, backing } = counted();
    const { result, unmount } = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }), {
      wrapper: StrictMode,
    });
    await settle();
    expect(seen).toEqual({ opens: 1, live: 1 });
    act(() => result.current.set('density', 100));
    expect(await result.current.flush()).toBe(true);
    expect(recordValue(backing.get('p.density'))).toBe(100);
    unmount();
    await settle();
    expect(seen).toEqual({ opens: 1, live: 0 });
  });

  it('flushes a write still queued at unmount', async () => {
    const { storage, backing } = counted();
    const { result, unmount } = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    act(() => result.current.set('density', 100));
    unmount();
    await settle();
    expect(recordValue(backing.get('p.density'))).toBe(100);
  });

  it('gives two components on one prefix the same store, open until the last unmounts', async () => {
    const { storage, seen } = counted();
    const a = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    const b = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    expect(b.result.current).toBe(a.result.current);
    a.unmount();
    await settle();
    expect(seen).toEqual({ opens: 1, live: 1 });
    b.unmount();
    await settle();
    expect(seen.live).toBe(0);
  });

  it('opens afresh on a remount after the close, reading what the last store wrote', async () => {
    const { storage, seen } = counted();
    const first = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    act(() => first.result.current.set('density', 100));
    first.unmount();
    await settle();
    const second = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    expect(second.result.current).not.toBe(first.result.current);
    expect(second.result.current.get('density')).toBe(100);
    expect(seen).toEqual({ opens: 2, live: 1 });
    second.unmount();
    await settle();
  });

  it('closes the store and opens another when the prefix changes', async () => {
    const { storage, seen } = counted(new Map([['q.density', 30]]));
    const { result, rerender, unmount } = renderHook(
      ({ prefix }) => usePrefsStore(SCHEMA, { storage, prefix }),
      { initialProps: { prefix: 'p.' } },
    );
    rerender({ prefix: 'q.' });
    await settle();
    expect(result.current.get('density')).toBe(30);
    expect(seen).toEqual({ opens: 2, live: 1 });
    unmount();
    await settle();
    expect(seen.live).toBe(0);
  });

  it('replaces the store when the schema changes, over the same records', async () => {
    const wider = {
      name: 'Test',
      children: { density: { ...SCHEMA.children.density, max: 1000 } },
    } satisfies PrefGroup;
    const { storage, seen } = counted();
    const { result, rerender, unmount } = renderHook(
      ({ schema }: { schema: typeof SCHEMA }) => usePrefsStore(schema, { storage, prefix: 'p.' }),
      { initialProps: { schema: SCHEMA } },
    );
    const narrow = result.current;
    act(() => narrow.set('density', 200));
    rerender({ schema: wider });
    expect(result.current.schema).toBe(wider);
    expect(result.current.get('density')).toBe(200);
    await settle();
    expect(narrow.closed).toBe(true);
    expect(seen).toEqual({ opens: 1, live: 1 });
    unmount();
    await settle();
    expect(seen.live).toBe(0);
  });

  it('keeps both stores open for two components with different schemas on one prefix', async () => {
    const other = {
      name: 'Other',
      children: {
        density: SCHEMA.children.density,
        zoom: { kind: 'number', name: 'Zoom', description: '', default: 1 },
      },
    } satisfies PrefGroup;
    const { storage, seen, backing } = counted();
    const a = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    const b = renderHook(() => usePrefsStore(other, { storage, prefix: 'p.' }));
    a.rerender();
    await settle();
    expect(a.result.current.closed).toBe(false);
    expect(b.result.current.closed).toBe(false);
    expect(a.result.current.schema).toBe(SCHEMA);
    expect(b.result.current.schema).toBe(other);

    act(() => a.result.current.set('density', 100));
    expect(b.result.current.get('density')).toBe(100);

    a.unmount();
    await settle();
    expect(a.result.current.closed).toBe(true);
    expect(b.result.current.closed).toBe(false);
    act(() => b.result.current.set('zoom', 3));
    expect(await b.result.current.flush()).toBe(true);
    expect(recordValue(backing.get('p.zoom'))).toBe(3);
    expect(seen).toEqual({ opens: 1, live: 1 });
    b.unmount();
    await settle();
    expect(seen.live).toBe(0);
  });

  it('keeps a write through a closed store out of storage and the other store sharing its prefix', async () => {
    const other = { name: 'Other', children: { density: SCHEMA.children.density } } satisfies PrefGroup;
    const { storage, backing } = counted();
    const a = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    const b = renderHook(() => usePrefsStore(other, { storage, prefix: 'p.' }));
    const closed = a.result.current;
    a.unmount();
    await settle();
    expect(closed.closed).toBe(true);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(closed.get('density')).toBe(72);
    closed.set('density', 100);
    warn.mockRestore();
    expect(closed.get('density')).toBe(100);
    expect(b.result.current.get('density')).toBe(72);
    expect(await b.result.current.flush()).toBe(true);
    expect(backing.has('p.density')).toBe(false);
    b.unmount();
    await settle();
  });

  it('gives a component mounting after a holder closed the store a fresh one that persists', async () => {
    const { storage, backing } = counted();
    const a = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    const b = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    await act(async () => {
      await a.result.current.close();
    });
    const c = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    expect(c.result.current.closed).toBe(false);
    act(() => c.result.current.set('density', 100));
    expect(await c.result.current.flush()).toBe(true);
    expect(recordValue(backing.get('p.density'))).toBe(100);
    b.rerender();
    expect(b.result.current).toBe(c.result.current);
    for (const each of [a, b, c]) each.unmount();
    await settle();
  });

  it('keeps a closed store\'s own writes when it is closed again', async () => {
    const mine = {
      name: 'Mine',
      children: { density: SCHEMA.children.density, zoom: { kind: 'number', name: 'Zoom', description: '', default: 1 } },
    } satisfies PrefGroup;
    const { storage } = counted();
    const a = renderHook(() => usePrefsStore(mine, { storage, prefix: 'p.' }));
    const b = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    const closed = a.result.current;
    await act(async () => {
      await closed.close();
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    closed.set('density', 100);
    a.unmount();
    await settle();
    closed.set('zoom', 2);
    warn.mockRestore();
    expect(closed.get('density')).toBe(100);
    expect(closed.get('zoom')).toBe(2);
    b.unmount();
    await settle();
  });

  it('reuses the cache, and its pending write, on a remount while the close waits for that write to land', async () => {
    const backing = new Map<string, unknown>();
    const inner = counted(backing).storage;
    // A write lands a tick after it is made.
    const storage: SyncStorageAdapter = { ...inner, set: (key, value) => new Promise((resolve) => setTimeout(() => resolve(inner.set(key, value)), 5)) };
    const first = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    act(() => first.result.current.set('density', 100));
    first.unmount();
    await act(async () => {
      await Promise.resolve();
    });
    expect(backing.has('p.density')).toBe(false);
    const again = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    expect(again.result.current.get('density')).toBe(100);
    await settle();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(again.result.current.closed).toBe(false);
    expect(again.result.current.get('density')).toBe(100);
    again.unmount();
    await settle();
  });

  it('releases the last storage listener after a failed write retries successfully', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { storage, seen, backing } = counted();
      const save = storage.set;
      const set = vi.fn<typeof save>().mockRejectedValue(new Error('offline'));
      storage.set = set;
      const { result, unmount } = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
      act(() => result.current.set('density', 100));
      unmount();
      await vi.advanceTimersByTimeAsync(0);
      expect(set).toHaveBeenCalled();
      expect(seen.live).toBe(1);
      set.mockImplementation(save);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(recordValue(backing.get('p.density'))).toBe(100);
      expect(seen.live).toBe(0);
    } finally {
      warn.mockRestore();
      vi.useRealTimers();
    }
  });

  it('persists again on a remount after a newer version stopped the cache an unmount left with a rejected write', async () => {
    const { storage, seen, backing } = counted();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const save = storage.set;
    storage.set = () => Promise.reject(new Error('offline'));
    const first = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    act(() => first.result.current.set('density', 100));
    first.unmount();
    await settle();
    expect(seen.live).toBe(1);
    storage.set = save;
    // Another tab, running a newer build.
    await act(async () => {
      await createMemoryAdapter(backing).set('p.$version', 9);
    });
    await settle();
    expect(seen.live).toBe(0);
    backing.clear();
    warn.mockRestore();
    const again = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    act(() => again.result.current.set('density', 50));
    again.unmount();
    await settle();
    expect(recordValue(backing.get('p.density'))).toBe(50);
  });

  it('closes a store opened by a render that never mounted', async () => {
    const { storage, seen } = counted();
    const Throws = (): never => {
      usePrefsStore(SCHEMA, { storage, prefix: 'p.' });
      throw new Error('never mounts');
    };
    expect(() => renderHook(() => Throws())).toThrow('never mounts');
    await settle();
    expect(seen.live).toBe(0);
  });

  it('lets go of storage after an open that threw, once the store that replaced it unmounts', async () => {
    // A record that cannot be cloned makes migrating it throw.
    const { storage, seen } = counted();
    const { listSync } = storage;
    storage.listSync = (prefix) => {
      listSync(prefix);
      return [['p.density', { f: () => 1 }]];
    };
    const migrations = [() => {}];
    expect(() => renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.', migrations }))).toThrow();
    storage.listSync = listSync;
    const OTHER = { ...SCHEMA, name: 'Other' } satisfies PrefGroup;
    const { unmount } = renderHook(() => usePrefsStore(OTHER, { storage, prefix: 'p.', migrations }));
    await settle();
    expect(seen.live).toBe(1);
    unmount();
    await settle();
    expect(seen.live).toBe(0);
  });

  it('closes the cache it opened where building the store over it throws', async () => {
    const { storage, seen } = counted();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => { throw new Error('strict console'); });
    const WARNS = { name: 'Test', children: { tags: { kind: 'list', name: 'Tags', description: '', default: [] } } } as unknown as PrefGroup;
    expect(() => renderHook(() => usePrefsStore(WARNS, { storage, prefix: 'p.' }))).toThrow('strict console');
    warn.mockRestore();
    expect(seen.opens).toBeGreaterThan(0);
    await settle();
    expect(seen.live).toBe(0);
  });

  it('reads another store\'s write at once, even inside that store\'s own subscriber', async () => {
    const MODE = { kind: 'enum', name: 'Mode', description: '', default: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] } as const;
    const ONE = { name: 'One', children: { mode: MODE } } as const satisfies PrefGroup;
    const TWO = { name: 'Two', children: { mode: MODE, gap: { kind: 'number', name: 'Gap', description: '', default: 1, scopes: [{ selector: 'mode' }] } } } as const satisfies PrefGroup;
    const { storage } = counted();
    const a = renderHook(() => usePrefsStore(ONE, { storage, prefix: 'p.' }));
    const b = renderHook(() => usePrefsStore(TWO, { storage, prefix: 'p.' }));
    const two = b.result.current;
    act(() => two.set('gap', 7, { at: { mode: 'b' } }));
    expect(two.get('gap')).toBe(1);
    expect(two.stored()).not.toHaveProperty('mode');
    const seen: unknown[] = [];
    const heard: unknown[] = [];
    a.result.current.subscribe(() => seen.push(two.get('mode'), two.get('gap'), two.values(), two.stored().mode));
    two.subscribe((changes) => heard.push(...changes.map((c) => [c.path, c.value])));
    act(() => a.result.current.set('mode', 'b'));
    expect(seen).toEqual(['b', 7, { mode: 'b', gap: 7 }, 'b']);
    expect(heard).toEqual([['mode', 'b'], ['gap', 7]]);
    a.unmount();
    b.unmount();
    await settle();
  });

  it('answers for storage, not for its own copy, once a component closes the store', async () => {
    const settled = async (promise: Promise<void>) => {
      let done = false;
      void promise.then(() => (done = true));
      await settle();
      return done;
    };
    const { storage } = counted(new Map([['p.density', 20]]));
    const read = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    await read.result.current.close();
    expect(await read.result.current.read()).toBe(true);
    expect(await settled(read.result.current.whenRead())).toBe(true);
    read.unmount();
    await settle();

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { listSync } = storage;
    storage.listSync = () => { throw new Error('offline'); };
    const unread = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    const store = unread.result.current;
    void store.close();
    storage.listSync = listSync;
    expect(await store.read()).toBe(false);
    expect(await settled(store.whenRead())).toBe(false);
    unread.unmount();
    await settle();
    warn.mockRestore();
  });

  it('ends pending readiness calls when another store still holds the cache', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { storage } = counted(new Map([['p.density', 20]]));
    const other = { ...SCHEMA, name: 'Other' };
    storage.listSync = () => { throw new Error('offline'); };
    let land!: (records: [string, unknown][]) => void;
    storage.list = () => new Promise((resolve) => { land = resolve; });
    const first = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    const second = renderHook(() => usePrefsStore(other, { storage, prefix: 'p.' }));
    try {
      const pending = first.result.current.read();
      let ready = false;
      void first.result.current.whenRead().then(() => { ready = true; });
      await first.result.current.close();
      expect(await pending).toBe(false);
      await act(async () => {
        land([['p.density', 20]]);
        expect(await second.result.current.read()).toBe(true);
      });
      expect(ready).toBe(false);
    } finally {
      second.unmount();
      first.unmount();
      warn.mockRestore();
    }
  });

  it('resolves close as flush does, with whether every queued write landed', async () => {
    const { storage } = counted();
    const { result, unmount } = renderHook(() => usePrefsStore(SCHEMA, { storage, prefix: 'p.' }));
    act(() => result.current.set('density', 30));
    expect(await result.current.close()).toBe(true);
    unmount();
    await settle();
  });
});
