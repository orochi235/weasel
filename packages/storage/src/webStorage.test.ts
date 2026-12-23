import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRecordCache } from './records';
import { localStorageAdapter, readLocal, writeLocal } from './webStorage';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('readLocal and writeLocal', () => {
  it('read back what they write, as localStorageAdapter does', async () => {
    expect(writeLocal('k', { folded: ['a'] })).toBe(true);
    expect(readLocal('k')).toEqual({ folded: ['a'] });
    expect(await localStorageAdapter.get('k')).toEqual({ folded: ['a'] });
    await localStorageAdapter.set('j', 3);
    expect(readLocal('j')).toBe(3);
  });

  it('read nothing as undefined, and plain text as itself', () => {
    expect(readLocal('absent')).toBeUndefined();
    localStorage.setItem('raw', 'dark mode');
    expect(readLocal('raw')).toBe('dark mode');
  });

  it('remove the key for undefined', () => {
    writeLocal('k', 1);
    expect(writeLocal('k', undefined)).toBe(true);
    expect(localStorage.getItem('k')).toBeNull();
  });

  it('answer undefined and false where the browser refuses storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(readLocal('k')).toBeUndefined();
    expect(writeLocal('k', 1)).toBe(false);
  });
});

describe('readLocal and writeLocal over another area', () => {
  it('read and write it as they do localStorage, and answer a refusal the same way', () => {
    const held = new Map<string, string>();
    const area = {
      getItem: (key: string) => held.get(key) ?? null,
      setItem: (key: string, value: string) => void held.set(key, value),
      removeItem: (key: string) => void held.delete(key),
    };
    expect(writeLocal('k', { a: 1 }, area)).toBe(true);
    expect(held.get('k')).toBe('{"a":1}');
    expect(readLocal('k', area)).toEqual({ a: 1 });
    expect(localStorage.getItem('k')).toBeNull();
    writeLocal('k', undefined, area);
    expect(held.has('k')).toBe(false);
    const full = { ...area, setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } };
    expect(writeLocal('k', 1, full)).toBe(false);
  });
});

describe('a subscription to localStorageAdapter', () => {
  it('reports a key writeLocal wrote with localStorage as its area when another tab clears it', () => {
    const seen: [string, unknown][] = [];
    const stop = localStorageAdapter.subscribe!('p:', (changes) => seen.push(...changes));
    writeLocal('p:k', 1, localStorage);
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
    stop();
    expect(seen).toEqual([['p:k', undefined]]);
  });

  describe('hearing a peer late', () => {
    const hear = () => {
      const seen: [string, unknown][] = [];
      const stop = localStorageAdapter.subscribe!('p:', (changes) => seen.push(...changes));
      return { seen, stop };
    };
    /** A peer's write now, returning the delivery of its event. */
    const peer = (raw: string | null): (() => void) => {
      if (raw === null) localStorage.removeItem('p:k');
      else localStorage.setItem('p:k', raw);
      return () => void window.dispatchEvent(new StorageEvent('storage', { key: 'p:k', newValue: raw, storageArea: localStorage }));
    };
    const peerClear = (): (() => void) => {
      localStorage.clear();
      return () => void window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
    };

    it.each<[string, string | null, unknown]>([
      ['set, then a set of our own', '1', 2],
      ['set, then a delete of our own', '1', undefined],
      ['delete, then a set of our own', null, 2],
    ])('reports nothing for a %s', async (_, theirs, ours) => {
      await localStorageAdapter.set('p:k', 0);
      const { seen, stop } = hear();
      const deliver = peer(theirs);
      await localStorageAdapter.set('p:k', ours);
      deliver();
      stop();
      expect(seen).toEqual([]);
    });

    it('reports only the newer of two sets, once', () => {
      const { seen, stop } = hear();
      const events = [peer('1'), peer('2')];
      for (const deliver of events) deliver();
      stop();
      expect(seen).toEqual([['p:k', 2]]);
    });

    it('reports a key set and then cleared as deleted', () => {
      const { seen, stop } = hear();
      const events = [peer('1'), peerClear()];
      for (const deliver of events) deliver();
      stop();
      expect(seen).toEqual([['p:k', undefined]]);
    });
  });

  it('drops an event heard once the browser refuses storage, and lets a subscriber throw', () => {
    const uncaught = vi.fn((e: ErrorEvent) => e.preventDefault());
    window.addEventListener('error', uncaught);
    const on = vi.fn(() => { throw new Error('the subscriber'); });
    const stop = localStorageAdapter.subscribe!('p:', on);
    const area = localStorage;
    const event = () => new StorageEvent('storage', { key: 'p:k', newValue: '1', storageArea: area });
    area.setItem('p:k', '1');
    window.dispatchEvent(event());
    expect(on).toHaveBeenCalledTimes(1);
    expect(uncaught).toHaveBeenCalledTimes(1);
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    window.dispatchEvent(event());
    stop();
    window.removeEventListener('error', uncaught);
    expect(on).toHaveBeenCalledTimes(1);
    expect(uncaught).toHaveBeenCalledTimes(1);
  });
});

describe('a record cache over localStorage reading back a contested record', () => {
  it('takes what JSON kept of its own write as unchanged', async () => {
    let release = (): void => {};
    const gate = new Promise<void>((r) => (release = r));
    const slow = {
      ...localStorageAdapter,
      set: async (key: string, value: unknown) => {
        await gate;
        await localStorageAdapter.set(key, value);
      },
    };
    const cache = createRecordCache({ storage: slow, prefix: 'p:' });
    const remote: unknown[] = [];
    cache.subscribe((changes) => remote.push(...changes.filter((c) => c.origin === 'remote')));
    const held = { a: 1, b: undefined, at: new Date(5), z: -0 };
    cache.set('x', held);
    const sent = cache.flush();
    localStorage.setItem('p:x', '{"a":2}');
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'p:x', newValue: '{"a":2}', storageArea: localStorage }),
    );
    release();
    await sent;
    await new Promise((r) => setTimeout(r, 0));
    expect(remote).toEqual([]);
    expect(cache.get('x')).toBe(held);
    await cache.close();
  });
});

describe('localStorageAdapter deleting a record JSON could not keep', () => {
  it('warns about the key again when a later value loses data', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await localStorageAdapter.set('gone', { at: new Date(0) });
    await localStorageAdapter.delete('gone');
    await localStorageAdapter.set('gone', { at: new Date(1) });
    expect(warn).toHaveBeenCalledTimes(2);
    writeLocal('area', new Date(0), sessionStorage);
    writeLocal('area', undefined, sessionStorage);
    writeLocal('area', new Date(1), sessionStorage);
    expect(warn).toHaveBeenCalledTimes(4);
  });
});

describe('a lossy value written after another tab cleared the storage', () => {
  it.each([true, false])('warns again (subscribed: %s)', async (subscribed) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stop = subscribed ? localStorageAdapter.subscribe!('', () => {}) : () => {};
    await localStorageAdapter.set('cleared', new Date(0));
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
    await localStorageAdapter.set('cleared', new Date(1));
    await localStorageAdapter.set('cleared', new Date(2));
    expect(warn).toHaveBeenCalledTimes(2);
    stop();
  });
});

describe('writeLocal with an area of its own where the browser refuses site data', () => {
  it('writes to the area, which readLocal reads back', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const held = new Map<string, string>();
    const area = {
      getItem: (key: string) => held.get(key) ?? null,
      setItem: (key: string, value: string) => void held.set(key, value),
      removeItem: (key: string) => void held.delete(key),
    };
    expect(writeLocal('k', 1, area)).toBe(true);
    expect(readLocal('k', area)).toBe(1);
    expect(writeLocal('k', undefined, area)).toBe(true);
    expect(held.size).toBe(0);
  });
});
