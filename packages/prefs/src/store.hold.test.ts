import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { createPrefsStore, type PrefChange } from './store';

const SCHEMA = {
  name: 'Test',
  children: {
    grid: { kind: 'boolean', name: 'Grid', description: '', default: true },
    density: { kind: 'number', name: 'Density', description: '', default: 72, min: 4, max: 288 },
    name: { kind: 'string', name: 'Name', description: '', default: 'untitled' },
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
});
