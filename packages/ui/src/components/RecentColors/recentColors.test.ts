import { describe, it, expect, vi } from 'vitest';
import { createRecentColorsStore, type RecentColorsStorage } from './recentColors';

function memoryStorage(initial: Record<string, string> = {}): RecentColorsStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = v; },
  };
}

describe('createRecentColorsStore', () => {
  it('puts the most recent color first', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record('#ff0000ff');
    store.record('#00ff00ff');
    store.record('#0000ffff');
    expect(store.get()).toEqual(['#0000ffff', '#00ff00ff', '#ff0000ff']);
  });

  it('moves a repeated color to the head instead of listing it twice', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record('#ff0000ff');
    store.record('#00ff00ff');
    store.record('#ff0000ff');
    expect(store.get()).toEqual(['#ff0000ff', '#00ff00ff']);
  });

  it('dedupes spellings of one color', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record('#F00');
    store.record('#ff0000');
    store.record('#FF0000FF');
    expect(store.get()).toEqual(['#ff0000ff']);
  });

  it('caps the list, dropping the oldest', () => {
    const store = createRecentColorsStore({ storage: null, limit: 3 });
    for (const c of ['#111111', '#222222', '#333333', '#444444']) store.record(c);
    expect(store.get()).toEqual(['#444444ff', '#333333ff', '#222222ff']);
  });

  it('reads a fractional limit as its whole part', () => {
    const fill = (limit: number) => {
      const store = createRecentColorsStore({ storage: null, limit });
      for (let i = 0; i < 20; i++) store.record(`#0000${i.toString(16).padStart(2, '0')}`);
      return store.get().length;
    };
    expect(fill(2.5)).toBe(2);
  });

  it('reads an infinite limit as the default, so the list stays bounded', () => {
    const store = createRecentColorsStore({ storage: null, limit: Infinity });
    for (let i = 0; i < 20; i++) store.record(`#0000${i.toString(16).padStart(2, '0')}`);
    expect(store.get()).toHaveLength(12);
  });

  it('defaults the cap to 12', () => {
    const store = createRecentColorsStore({ storage: null });
    for (let i = 0; i < 20; i++) store.record(`#0000${i.toString(16).padStart(2, '0')}`);
    expect(store.get()).toHaveLength(12);
    expect(store.get()[0]).toBe('#000013ff');
  });

  it('records several colors at once in the order given, like a gradient stop list', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record('#ffffffff');
    store.record(['#ff0000ff', '#0000ffff', '#ff0000ff']);
    expect(store.get()).toEqual(['#ff0000ff', '#0000ffff', '#ffffffff']);
  });

  it('ignores empty strings, and does not notify when nothing changed', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record('#ff0000ff');
    const listener = vi.fn();
    store.subscribe(listener);
    const before = store.get();
    store.record(['', '  ']);
    store.record('#ff0000ff');
    expect(listener).not.toHaveBeenCalled();
    expect(store.get()).toBe(before);
    store.record('#00ff00ff');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('persists to storage and reads it back', () => {
    const storage = memoryStorage();
    const a = createRecentColorsStore({ storage, key: 'k' });
    a.record('#ff0000ff');
    a.record('#00ff00ff');
    const b = createRecentColorsStore({ storage, key: 'k' });
    expect(b.get()).toEqual(['#00ff00ff', '#ff0000ff']);
  });

  it('keeps every store on one storage and key in step, so none overwrites another\'s colors', () => {
    const storage = memoryStorage();
    const a = createRecentColorsStore({ storage, key: 'k' });
    const b = createRecentColorsStore({ storage, key: 'k' });
    const heard = vi.fn();
    a.subscribe(heard);
    a.record('#ff0000ff');
    b.record('#0000ffff');
    expect(createRecentColorsStore({ storage, key: 'k' }).get()).toEqual(['#0000ffff', '#ff0000ff']);
    expect(a.get()).toEqual(['#0000ffff', '#ff0000ff']);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('catches up with a store on the same key that wrote while it had no subscribers', () => {
    const storage = memoryStorage();
    const a = createRecentColorsStore({ storage, key: 'k' });
    const b = createRecentColorsStore({ storage, key: 'k' });
    b.record('#0000ffff');
    expect(a.get()).toEqual(['#0000ffff']);
  });

  it('leaves stores on other keys alone', () => {
    const storage = memoryStorage();
    const a = createRecentColorsStore({ storage, key: 'a' });
    const b = createRecentColorsStore({ storage, key: 'b' });
    a.record('#ff0000ff');
    b.record('#0000ffff');
    expect(a.get()).toEqual(['#ff0000ff']);
  });

  it('clears what storage holds though the store had not read a peer\'s write', () => {
    const storage = memoryStorage();
    const a = createRecentColorsStore({ storage, key: 'k' });
    const b = createRecentColorsStore({ storage, key: 'k' });
    a.record('#ff0000ff');
    b.clear();
    expect(a.get()).toEqual([]);
    expect(createRecentColorsStore({ storage, key: 'k' }).get()).toEqual([]);
  });

  it('writes a record that matches the store\'s stale list but not what storage holds', () => {
    const storage = memoryStorage();
    const a = createRecentColorsStore({ storage, key: 'k', limit: 1 });
    const b = createRecentColorsStore({ storage, key: 'k', limit: 1 });
    a.record('#ff0000ff');
    b.record('#0000ffff');
    a.record('#ff0000ff');
    expect(b.get()).toEqual(['#ff0000ff']);
    expect(a.get()).toEqual(['#ff0000ff']);
  });

  it('never shortens a larger peer\'s history from a store with a smaller limit', () => {
    const storage = memoryStorage();
    const wide = createRecentColorsStore({ storage, key: 'k', limit: 5 });
    const narrow = createRecentColorsStore({ storage, key: 'k', limit: 2 });
    for (const c of ['#111111ff', '#222222ff', '#333333ff', '#444444ff']) wide.record(c);
    narrow.record('#555555ff');
    expect(narrow.get()).toEqual(['#555555ff', '#444444ff']);
    expect(wide.get()).toEqual(['#555555ff', '#444444ff', '#333333ff', '#222222ff']);
    wide.record('#666666ff');
    expect(wide.get()).toEqual(['#666666ff', '#555555ff', '#444444ff', '#333333ff', '#222222ff']);
    narrow.record('#777777ff');
    expect(JSON.parse(storage.data.k!)).toHaveLength(5);
    narrow.clear();
    expect(wide.get()).toEqual([]);
  });

  it('tries a failed write again even when the list looks unchanged', () => {
    const storage = memoryStorage();
    const setItem = storage.setItem;
    storage.setItem = () => { throw new Error('QuotaExceededError'); };
    const store = createRecentColorsStore({ storage, key: 'k' });
    store.record('#ff0000ff');
    storage.setItem = setItem;
    store.record('#ff0000ff');
    expect(JSON.parse(storage.data.k!)).toEqual(['#ff0000ff']);
  });

  it('discards a stored value that is not a list of colors', () => {
    expect(createRecentColorsStore({ storage: memoryStorage({ k: '{"x":1}' }), key: 'k' }).get()).toEqual([]);
    expect(createRecentColorsStore({ storage: memoryStorage({ k: 'not json' }), key: 'k' }).get()).toEqual([]);
    expect(createRecentColorsStore({ storage: memoryStorage({ k: '["#fff", 3]' }), key: 'k' }).get()).toEqual(['#ffffffff']);
  });

  it('keeps working in memory when storage throws', () => {
    const storage: RecentColorsStorage = {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('QuotaExceededError'); },
    };
    const store = createRecentColorsStore({ storage });
    expect(store.get()).toEqual([]);
    expect(() => store.record('#ff0000ff')).not.toThrow();
    store.record('#00ff00ff');
    expect(store.get()).toEqual(['#00ff00ff', '#ff0000ff']);
  });

  it('works when the localStorage accessor itself throws', () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => { throw new Error('SecurityError'); },
    });
    try {
      const store = createRecentColorsStore();
      store.record('#ff0000ff');
      expect(store.get()).toEqual(['#ff0000ff']);
    } finally {
      if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    }
  });

  it('clears', () => {
    const storage = memoryStorage();
    const store = createRecentColorsStore({ storage, key: 'k' });
    store.record('#ff0000ff');
    store.clear();
    expect(store.get()).toEqual([]);
    expect(createRecentColorsStore({ storage, key: 'k' }).get()).toEqual([]);
  });

  it('stops notifying after unsubscribe', () => {
    const store = createRecentColorsStore({ storage: null });
    const listener = vi.fn();
    const off = store.subscribe(listener);
    store.record('#ff0000ff');
    off();
    store.record('#00ff00ff');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('still tells the subscribers after one that throws', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = createRecentColorsStore({ storage: null });
    const listener = vi.fn();
    store.subscribe(() => { throw new Error('boom'); });
    store.subscribe(listener);
    expect(() => store.record('#ff0000ff')).not.toThrow();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledTimes(1);
    logged.mockRestore();
  });

  it('empties the list when another tab clears localStorage', () => {
    const key = 'test:recent-colors-cleared';
    const store = createRecentColorsStore({ key });
    const off = store.subscribe(() => {});
    store.record('#ff0000ff');
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
    expect(store.get()).toEqual([]);
    store.record('#00ff00ff');
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual(['#00ff00ff']);
    off();
    localStorage.removeItem(key);
  });

  it('keeps colors recorded while storage refused writes, though storage still reads', () => {
    const storage = memoryStorage({ k: '["#ffffffff"]' });
    storage.setItem = () => { throw new Error('QuotaExceededError'); };
    const store = createRecentColorsStore({ storage, key: 'k' });
    store.record('#ff0000ff');
    store.record('#00ff00ff');
    const off = store.subscribe(() => {});
    expect(store.get()).toEqual(['#00ff00ff', '#ff0000ff', '#ffffffff']);
    off();
  });

  it('keeps colors a failed write left in memory when another tab clears localStorage', () => {
    const key = 'test:recent-colors-unsaved-clear';
    const store = createRecentColorsStore({ key });
    const off = store.subscribe(() => {});
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
    try {
      store.record('#ff0000ff');
      window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
      expect(store.get()).toEqual(['#ff0000ff']);
    } finally {
      setItem.mockRestore();
      off();
      localStorage.removeItem(key);
    }
  });

  it('follows another tab when localStorage is passed explicitly', () => {
    const key = 'test:recent-colors-explicit';
    const store = createRecentColorsStore({ key, storage: localStorage });
    const heard = vi.fn();
    const off = store.subscribe(heard);
    localStorage.setItem(key, JSON.stringify(['#0000ffff']));
    window.dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage }));
    expect(store.get()).toEqual(['#0000ffff']);
    expect(heard).toHaveBeenCalledTimes(1);
    off();
    localStorage.removeItem(key);
  });

  it('reads what another tab wrote while it had no subscribers when one subscribes again', () => {
    const key = 'test:recent-colors-resubscribe';
    const store = createRecentColorsStore({ key });
    store.subscribe(() => {})();
    localStorage.setItem(key, JSON.stringify(['#0000ffff']));
    const off = store.subscribe(() => {});
    expect(store.get()).toEqual(['#0000ffff']);
    store.record('#ff0000ff');
    expect(JSON.parse(localStorage.getItem(key) ?? 'null')).toEqual(['#ff0000ff', '#0000ffff']);
    off();
    localStorage.removeItem(key);
  });

  it('ignores another storage area being cleared', () => {
    const key = 'test:recent-colors-session';
    const store = createRecentColorsStore({ key });
    const off = store.subscribe(() => {});
    store.record('#ff0000ff');
    localStorage.removeItem(key);
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: sessionStorage }));
    expect(store.get()).toEqual(['#ff0000ff']);
    off();
  });
});
