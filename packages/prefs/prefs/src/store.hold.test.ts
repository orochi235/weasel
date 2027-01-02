import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { openPrefsSync } from './open';
import { recordValue } from './stamp';
import { createPrefsStore, type PrefChange } from './store';

const SCHEMA = {
  name: 'Test',
  children: {
    grid: { kind: 'boolean', name: 'Grid', description: '', default: true },
    density: { kind: 'number', name: 'Density', description: '', default: 72, min: 4, max: 288 },
    name: { kind: 'string', name: 'Name', description: '', default: 'untitled' },
    mode: { kind: 'enum', name: 'Mode', description: '', default: 'dark', options: [{ value: 'dark', label: 'D' }, { value: 'light', label: 'L' }] },
    gap: { kind: 'number', name: 'Gap', description: '', default: 4, scopes: [{ selector: 'mode' }] },
  },
} satisfies PrefGroup;

const make = () => {
  const backing = new Map<string, unknown>();
  const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.', debounceMs: 0, maxWaitMs: 0 });
  const store = createPrefsStore(SCHEMA, cache);
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  return { store, backing, heard };
};

describe('PrefsStore.hold', () => {
  it('reads the held values and keeps every write in memory until released', async () => {
    const { store, backing, heard } = make();
    store.set('density', 100);
    await store.flush();
    const release = store.hold({ grid: false, density: 20, gone: 1 });
    expect([store.get('grid'), store.get('density'), store.get('name')]).toEqual([false, 20, 'untitled']);
    expect(heard.at(-1)!.map((c) => [c.path, c.value]).sort()).toEqual([['density', 20], ['grid', false]]);
    store.set('name', 'held');
    expect(store.get('name')).toBe('held');
    await store.flush();
    expect([...backing.keys()].some((k) => k.endsWith('name'))).toBe(false);
    heard.length = 0;
    release();
    expect([store.get('grid'), store.get('density'), store.get('name')]).toEqual([true, 100, 'untitled']);
    expect(heard.flat().map((c) => c.path).sort()).toEqual(['density', 'grid', 'name']);
    // A second release, or one a later hold replaced, does nothing.
    const first = store.hold({ grid: false });
    store.hold({ density: 30 });
    first();
    expect([store.get('grid'), store.get('density')]).toEqual([true, 30]);
  });

  it('holds nothing once the store is closed', async () => {
    const { store } = make();
    await store.close();
    store.hold({ grid: false })();
    expect(store.get('grid')).toBe(true);
  });

  it.each([
    ['last', { gap: 10, mode: 'light' }],
    ['first', { mode: 'light', gap: 10 }],
  ])('sets a scoped value for the option the held selector names, listed %s', (_, values) => {
    const { store } = make();
    store.set('gap', { $by: 'mode', $in: { dark: 1, light: 2 } });
    store.hold(values);
    expect([store.get('mode'), store.get('gap'), store.get('gap', { at: { mode: 'dark' } })]).toEqual(['light', 10, 1]);
  });

  it('flushes the writes queued before it, whatever it writes itself', async () => {
    const backing = new Map<string, unknown>();
    const store = createPrefsStore(SCHEMA, createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.', debounceMs: 60_000, maxWaitMs: 60_000 }));
    store.set('density', 100);
    const release = store.hold({ density: 20 });
    store.set('name', 'held');
    expect(await store.flush()).toBe(true);
    expect([...backing.keys()]).toEqual(['p.density']);
    expect(recordValue(backing.get('p.density'))).toBe(100);
    release();
    expect(store.get('density')).toBe(100);
  });

  it('reads storage that could not be read before it, and shows what it found once released', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const memory = createMemoryAdapter(new Map<string, unknown>([['p.density', 90]]));
    let fail = true;
    const store = openPrefsSync(SCHEMA, {
      prefix: 'p.',
      storage: {
        ...memory,
        listSync: (prefix) => {
          if (fail) throw new Error('locked');
          return memory.listSync(prefix);
        },
      },
    });
    const release = store.hold({ density: 20 });
    const read = store.whenRead();
    fail = false;
    expect(await store.read()).toBe(true);
    await read;
    expect(store.get('density')).toBe(20);
    release();
    expect(store.get('density')).toBe(90);
    vi.restoreAllMocks();
  });
});
