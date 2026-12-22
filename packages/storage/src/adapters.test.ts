import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeAdapterContract } from './adapterContract';
import { createDefaultStorage, defaultStorage, fallbackStorage, resetDefaultStorage } from './defaultStorage';
import { createIndexedDbAdapter, indexedDbAdapter } from './indexedDb';
import { createMemoryAdapter, noneAdapter } from './memory';
import { urlHashAdapter } from './urlHashAdapter';
import { localStorageAdapter, sessionStorageAdapter } from './webStorage';
import { decodeUrlHash, encodeUrlHash } from './urlHash';

describeAdapterContract('createMemoryAdapter', () => {
  const backing = new Map<string, unknown>();
  const peer = createMemoryAdapter(backing);
  return { adapter: createMemoryAdapter(backing), binary: true, foreign: peer };
});

let database = 0;
describeAdapterContract('createIndexedDbAdapter', () => {
  const name = `contract-${database++}`;
  return {
    adapter: createIndexedDbAdapter({ database: name }),
    binary: true,
    foreign: createIndexedDbAdapter({ database: name }),
  };
});

/** jsdom has one window, so no `storage` event ever arrives from another tab.
 *  This writes the key and dispatches the event another tab's write would —
 *  a stand-in for the browser, not a test of it. */
function foreignWebStorage(area: Storage) {
  const fire = (key: string, newValue: string | null): void => {
    window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea: area }));
  };
  return {
    set: (key: string, value: unknown) => {
      const raw = JSON.stringify(value);
      area.setItem(key, raw);
      fire(key, raw);
    },
    delete: (key: string) => {
      area.removeItem(key);
      fire(key, null);
    },
  };
}

describeAdapterContract('localStorageAdapter', () => {
  localStorage.clear();
  return { adapter: localStorageAdapter, binary: false, foreign: foreignWebStorage(localStorage) };
});

// A same-origin frame in the tab shares sessionStorage, and its writes arrive as `storage` events.
describeAdapterContract('sessionStorageAdapter', () => {
  sessionStorage.clear();
  return { adapter: sessionStorageAdapter, binary: false, foreign: foreignWebStorage(sessionStorage) };
});

function foreignHash() {
  const edit = (change: (map: Record<string, string>) => void): void => {
    const raw = decodeUrlHash(window.location.hash.replace(/^#/, ''));
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    change(map);
    window.location.hash = encodeUrlHash(JSON.stringify(map));
  };
  return {
    set: (key: string, value: unknown) =>
      edit((map) => {
        map[key] = JSON.stringify(value);
      }),
    delete: (key: string) =>
      edit((map) => {
        delete map[key];
      }),
  };
}

describeAdapterContract('urlHashAdapter', () => {
  window.history.replaceState(null, '', '#');
  return { adapter: urlHashAdapter, binary: false, foreign: foreignHash() };
});

describe('localStorageAdapter', () => {
  beforeEach(() => localStorage.clear());

  it('reads a value stored before records existed, raw or JSON', async () => {
    localStorage.setItem('lk:old:theme', 'dark');
    localStorage.setItem('lk:old:doc', '{"version":3}');
    expect(await localStorageAdapter.get('lk:old:theme')).toBe('dark');
    expect(await localStorageAdapter.get('lk:old:doc')).toEqual({ version: 3 });
  });

  it('rejects a write that does not land', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('QuotaExceeded', 'QuotaExceededError');
    });
    await expect(localStorageAdapter.set('k', 'v')).rejects.toThrow('QuotaExceeded');
  });

  it('warns once per key when JSON would change the value, and stores what JSON keeps', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await localStorageAdapter.set('lk:w:a', { at: new Set([1]) });
    await localStorageAdapter.set('lk:w:a', { at: new Set([2]) });
    await localStorageAdapter.set('lk:w:b', { fine: [1, 'x', null], skipped: undefined });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(await localStorageAdapter.get('lk:w:a')).toEqual({ at: {} });
    warn.mockRestore();
  });

  it('warns about a negative zero and an array with holes, which JSON reads back changed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await localStorageAdapter.set('lk:w:zero', { at: -0 });
    await localStorageAdapter.set('lk:w:holes', [1, , 3]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

describe('localStorageAdapter — another tab clearing the store', () => {
  beforeEach(() => localStorage.clear());

  it('reports every record under the prefix as deleted', async () => {
    await localStorageAdapter.set('lk:c:mine', 1);
    await localStorageAdapter.set('lk:d:other', 2);
    const heard: [string, unknown][] = [];
    const off = localStorageAdapter.subscribe!('lk:c:', (changes) => heard.push(...changes));
    try {
      foreignWebStorage(localStorage).set('lk:c:theirs', 3);
      await localStorageAdapter.set('lk:c:late', 4);
      heard.length = 0;
      localStorage.clear();
      // What `clear()` in another tab fires here: no key, no values.
      window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
      expect(new Map(heard)).toEqual(
        new Map([
          ['lk:c:mine', undefined],
          ['lk:c:theirs', undefined],
          ['lk:c:late', undefined],
        ]),
      );
      heard.length = 0;
      window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
      expect(heard).toEqual([]);
    } finally {
      off();
    }
  });
});

describe('urlHashAdapter', () => {
  const setHash = (json: string): void => {
    window.history.replaceState(null, '', `#${encodeUrlHash(json)}`);
  };

  it('reads a fragment that is JSON but not a record map as empty', async () => {
    for (const json of ['null', '7', '"text"', '[1]']) {
      window.history.replaceState(null, '', '#');
      await urlHashAdapter.list('');
      setHash(json);
      expect(await urlHashAdapter.list('')).toEqual([]);
      expect(await urlHashAdapter.get('k')).toBeUndefined();
      await urlHashAdapter.set('k', 1);
      expect(await urlHashAdapter.get('k')).toBe(1);
    }
  });

  it('reads an object with an entry that is not stored text as a foreign fragment, leaving its records alone', async () => {
    window.history.replaceState(null, '', '#');
    await urlHashAdapter.set('p:a', 1);
    const heard: unknown[] = [];
    const stop = urlHashAdapter.subscribe!('p:', (changes) => heard.push(...changes));
    setHash('{"page":2}');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(heard).toEqual([]);
    setHash('{"a":"1","b":{"nested":true}}');
    expect(await urlHashAdapter.list('')).toEqual([['p:a', 1]]);
    expect(await urlHashAdapter.get('p:a')).toBe(1);
    await urlHashAdapter.set('p:b', 2);
    expect(await urlHashAdapter.list('p:')).toEqual([
      ['p:a', 1],
      ['p:b', 2],
    ]);
    stop();
  });

  it('warns once per key when JSON would change the value, as localStorage does', async () => {
    window.history.replaceState(null, '', '#');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await urlHashAdapter.set('lk:w:a', { at: new Date(0) });
    await urlHashAdapter.set('lk:w:a', { at: new Date(1) });
    await urlHashAdapter.set('lk:w:b', { fine: [1, 'x', null] });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('warns about a deleted key again when a later value loses data', async () => {
    window.history.replaceState(null, '', '#');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await urlHashAdapter.set('lk:w:gone', { at: new Date(0) });
    await urlHashAdapter.delete('lk:w:gone');
    await urlHashAdapter.set('lk:w:gone', { at: new Date(1) });
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('leaves no fragment once its last record is deleted', async () => {
    window.history.replaceState(null, '', '#');
    await urlHashAdapter.set('k', 1);
    await urlHashAdapter.delete('k');
    expect(window.location.hash).toBe('');
    expect(window.location.href.endsWith('#')).toBe(false);
  });

  it('reports no change, and keeps its records, when the fragment turns to an anchor', async () => {
    window.history.replaceState(null, '', '#');
    await urlHashAdapter.set('p:a', 1);
    const heard: unknown[] = [];
    const stop = urlHashAdapter.subscribe!('p:', (changes) => heard.push(...changes));
    window.history.replaceState(null, '', '#section');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(heard).toEqual([]);
    await urlHashAdapter.set('p:b', 2);
    expect(await urlHashAdapter.list('p:')).toEqual([
      ['p:a', 1],
      ['p:b', 2],
    ]);
    window.history.replaceState(null, '', '#section');
    await urlHashAdapter.delete('p:a');
    expect(await urlHashAdapter.list('p:')).toEqual([['p:b', 2]]);
    stop();
  });

  it('leaves an anchor alone when the last record it remembers is deleted', async () => {
    window.history.replaceState(null, '', '#');
    await urlHashAdapter.set('p:a', 1);
    window.history.replaceState(null, '', '#section');
    await urlHashAdapter.delete('p:a');
    expect(window.location.hash).toBe('#section');
    await urlHashAdapter.set('p:b', 2);
    expect(await urlHashAdapter.list('')).toEqual([['p:b', 2]]);
    await urlHashAdapter.delete('p:b');
    expect(window.location.hash).toBe('');
  });

  it('still reports a change made elsewhere when a write of its own lands before the hashchange', async () => {
    window.history.replaceState(null, '', '#');
    await urlHashAdapter.set('p:a', 1);
    const heard: unknown[] = [];
    const stop = urlHashAdapter.subscribe!('p:', (changes) => heard.push(...changes));
    setHash('{"p:a":"1","p:f":"9"}');
    await urlHashAdapter.set('p:b', 2);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(heard).toEqual([['p:f', 9]]);
    stop();
  });

  it('keeps the page path under a base element', async () => {
    const path = window.location.pathname;
    window.history.replaceState(null, '', '/editor');
    const base = document.createElement('base');
    base.href = '/assets/';
    document.head.append(base);
    try {
      await urlHashAdapter.set('k', 1);
      expect(window.location.pathname).toBe('/editor');
      await urlHashAdapter.delete('k');
      expect(window.location.pathname).toBe('/editor');
    } finally {
      base.remove();
      window.history.replaceState(null, '', path);
    }
  });

  it('keeps the history state a router left', async () => {
    window.history.replaceState({ route: 'lab' }, '', '#');
    await urlHashAdapter.set('k', 1);
    expect(window.history.state).toEqual({ route: 'lab' });
  });
});

describe('createMemoryAdapter', () => {
  it('tells every peer of a write though an earlier one throws, and reports the throw', async () => {
    const thrown: unknown[] = [];
    const queue = globalThis.queueMicrotask;
    vi.spyOn(globalThis, 'queueMicrotask').mockImplementation((task) =>
      queue(() => {
        try {
          task();
        } catch (error) {
          thrown.push(error);
        }
      }),
    );
    const backing = new Map<string, unknown>();
    const boom = new Error('boom');
    createMemoryAdapter(backing).subscribe!('', () => {
      throw boom;
    });
    const heard = vi.fn();
    createMemoryAdapter(backing).subscribe!('', heard);
    await createMemoryAdapter(backing).set('k', 1);
    await new Promise((resolve) => setTimeout(resolve, 0));
    vi.restoreAllMocks();
    expect(heard).toHaveBeenCalledWith([['k', 1]]);
    expect(thrown).toEqual([boom]);
  });
});

describe('noneAdapter', () => {
  it('stores nothing', async () => {
    await noneAdapter.set('k', 'v');
    expect(await noneAdapter.get('k')).toBeUndefined();
    expect(await noneAdapter.list('')).toEqual([]);
  });
});

describe('defaultStorage', () => {
  afterEach(() => {
    resetDefaultStorage();
    vi.unstubAllGlobals();
  });

  it('is IndexedDB where it opens', async () => {
    expect(await defaultStorage()).toBe(indexedDbAdapter);
  });

  it('falls back to localStorage, with a warning, where it will not', async () => {
    vi.stubGlobal('indexedDB', undefined);
    // The shared adapter may already hold an open database from the case above.
    vi.resetModules();
    const fresh = await import('./defaultStorage');
    const freshWeb = await import('./webStorage');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await fresh.defaultStorage()).toBe(freshWeb.localStorageAdapter);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('IndexedDB would not open'),
      expect.anything(),
    );
    warn.mockRestore();
  });
});

describe('createDefaultStorage', () => {
  it('probes the preferred adapter once until reset', async () => {
    const preferred = createMemoryAdapter();
    const list = vi.spyOn(preferred, 'list');
    const { defaultStorage: pick, resetDefaultStorage: reset } = createDefaultStorage(preferred);
    expect(await pick()).toBe(preferred);
    expect(await pick()).toBe(preferred);
    expect(list).toHaveBeenCalledTimes(1);
    reset();
    await pick();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('falls back to localStorage under its label where the preferred adapter will not open', async () => {
    const broken = { ...createMemoryAdapter(), list: () => Promise.reject(new Error('no')) };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { defaultStorage: pick } = createDefaultStorage(broken, 'the test store');
    expect(await pick()).toBe(localStorageAdapter);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('the test store would not open'),
      expect.anything(),
    );
    warn.mockRestore();
  });

  it('falls back when the preferred adapter has not answered within its wait', async () => {
    vi.useFakeTimers();
    const hung = { ...createMemoryAdapter(), list: () => new Promise<[string, unknown][]>(() => {}) };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const picked = fallbackStorage(hung, localStorageAdapter, 'the test store', 2000);
    await vi.advanceTimersByTimeAsync(2000);
    expect(await picked).toBe(localStorageAdapter);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('the test store did not answer'));
    warn.mockRestore();
    vi.useRealTimers();
  });
});

describe('listSync', () => {
  it('exists exactly on the adapters that can read without waiting', () => {
    expect(localStorageAdapter.listSync).toBeTypeOf('function');
    expect(sessionStorageAdapter.listSync).toBeTypeOf('function');
    expect(createMemoryAdapter().listSync).toBeTypeOf('function');
    expect(noneAdapter.listSync).toBeTypeOf('function');
    expect(createIndexedDbAdapter({ database: 'no-sync' }).listSync).toBeUndefined();
    expect(urlHashAdapter.listSync).toBeUndefined();
  });
});
