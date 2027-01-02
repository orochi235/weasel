/** `PrefsStore.batch`: several writes heard as one. */
import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { createPrefsStore, type PrefChange } from './store';

const SCHEMA = {
  name: 'Test',
  children: {
    grid: { kind: 'boolean', name: 'Grid', description: '', default: true },
    density: { kind: 'number', name: 'Density', description: '', default: 72 },
    name: { kind: 'string', name: 'Name', description: '', default: 'untitled' },
  },
} satisfies PrefGroup;

function make() {
  const backing = new Map<string, unknown>();
  const store = createPrefsStore(SCHEMA, createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.' }));
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  return { store, heard, backing };
}

describe('PrefsStore.batch', () => {
  it('tells a subscriber once, of every leaf written at its last value', () => {
    const { store, heard } = make();
    store.batch(() => {
      store.set('density', 10);
      store.set('grid', false);
      store.set('density', 20);
      expect(store.get('density')).toBe(20);
      expect(store.values()).toEqual({ grid: false, density: 20, name: 'untitled' });
    });
    expect(heard).toEqual([[
      { path: 'density', value: 20, origin: 'local' },
      { path: 'grid', value: false, origin: 'local' },
    ]]);
    store.set('name', 'doc');
    expect(heard[1]).toEqual([{ path: 'name', value: 'doc', origin: 'local' }]);
  });

  it('says nothing for a batch that writes nothing, and returns what it ran', () => {
    const { store, heard } = make();
    expect(store.batch(() => store.get('density'))).toBe(72);
    expect(heard).toEqual([]);
  });

  it('keeps and announces the writes made before a throw', () => {
    const { store, heard } = make();
    expect(() => store.batch(() => {
      store.set('density', 10);
      throw new Error('stop');
    })).toThrow('stop');
    expect(heard).toEqual([[{ path: 'density', value: 10, origin: 'local' }]]);
  });

  it('persists every write', async () => {
    const { store, backing } = make();
    store.batch(() => {
      store.set('density', 10);
      store.set('name', 'doc');
    });
    await store.flush();
    expect([...backing.keys()].sort()).toEqual(['p.density', 'p.name']);
  });

  it('tells every subscriber last of the value a subscriber wrote in answer to a batch', () => {
    const { store } = make();
    const later: unknown[] = [];
    store.subscribe((changes) => {
      if (changes.some((c) => c.value === 100)) store.set('density', 96);
    });
    store.subscribe((changes) => later.push(...changes.map((c) => c.value)));
    store.batch(() => store.set('density', 100));
    expect(store.get('density')).toBe(96);
    expect(later.at(-1)).toBe(96);
  });
});
