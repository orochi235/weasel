import { createMemoryAdapter, createRecordCache, localStorageAdapter } from '@weasel-js/storage';
import { recordValue } from './stamp';
import { describe, expect, it, vi } from 'vitest';
import { type PrefGroup, type PrefLeaf, VERSION_RECORD } from '@weasel-js/prefs-schema';
import { createPrefsStore, type PrefChange, type PrefsStore } from './store';

const SCHEMA = {
  name: 'Test',
  children: {
    view: {
      name: 'View',
      children: {
        grid: { kind: 'boolean', name: 'Grid', description: '', default: true },
        density: { kind: 'number', name: 'Density', description: '', default: 72, min: 4, max: 288 },
      },
    },
    name: { kind: 'string', name: 'Name', description: '', default: 'untitled' },
  },
} satisfies PrefGroup;

const make = (initial: [string, unknown][] = [], backing = new Map<string, unknown>()) => {
  const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.', initial });
  return { cache, store: createPrefsStore(SCHEMA, cache) };
};

describe('createPrefsStore', () => {
  it('reads the default for a leaf with no record', () => {
    const { store } = make();
    expect(store.get('view.grid')).toBe(true);
    expect(store.isSet('view.grid')).toBe(false);
  });

  it('reads a stored value, repaired', () => {
    const { store } = make([['view.density', 999], ['name', 'doc']]);
    expect(store.get('view.density')).toBe(288);
    expect(store.get('name')).toBe('doc');
  });

  it('stores a value stamped with the version it was set at, and reads a stamped or a bare record alike', () => {
    const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: [['name', 'bare'], ['view.density', { $at: 3, value: 30 }]] });
    const store = createPrefsStore(SCHEMA, cache, undefined, undefined, 3);
    expect(store.get('name')).toBe('bare');
    expect(store.get('view.density')).toBe(30);
    expect(store.stored()).toMatchObject({ name: 'bare', view: { density: 30 } });
    store.set('name', 'doc');
    expect(cache.get('name')).toEqual({ $at: 3, value: 'doc' });
    expect(store.get('name')).toBe('doc');
  });

  it('sets a leaf, pinning it even at its default', () => {
    const { store } = make();
    store.set('view.grid', true);
    expect(store.isSet('view.grid')).toBe(true);
    expect(store.unset().has('view.grid')).toBe(false);
  });

  it('writes the value it was given, unrepaired, and reads it repaired', async () => {
    const backing = new Map<string, unknown>();
    const { cache, store } = make([], backing);
    store.set('view.density', 999);
    await cache.flush();
    expect(recordValue(backing.get('p.view.density'))).toBe(999);
    expect(store.get('view.density')).toBe(288);
  });

  it('warns and ignores a set on a path the schema lacks', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { cache, store } = make();
    store.set('view.nope' as never, 1 as never);
    expect(cache.has('view.nope')).toBe(false);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('resets one leaf, a subtree, or everything', () => {
    const { store } = make([['view.grid', false], ['view.density', 10], ['name', 'x']]);
    store.reset('view.grid');
    expect(store.isSet('view.grid')).toBe(false);
    expect(store.isSet('view.density')).toBe(true);
    store.reset('view');
    expect(store.isSet('view.density')).toBe(false);
    expect(store.isSet('name')).toBe(true);
    store.reset();
    expect(store.isSet('name')).toBe(false);
  });

  it('warns and stores nothing on a reset of a path with no leaf at or under it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { store } = make([['view.density', 10]]);
    store.reset('veiw.gap');
    store.reset('view');
    expect(warn.mock.calls.map((c) => c[0])).toEqual(['[prefs] no leaf at or under "veiw.gap"; ignoring the reset']);
    warn.mockRestore();
  });

  it('builds a resolved value tree and keeps its identity until something changes', () => {
    const { store } = make([['name', 'doc']]);
    const first = store.values();
    expect(first).toEqual({ view: { grid: true, density: 72 }, name: 'doc' });
    expect(store.values()).toBe(first);
    expect(store.unset()).toBe(store.unset());
    store.set('name', 'other');
    expect(store.values()).not.toBe(first);
    expect(store.unset()).toEqual(new Set(['view.grid', 'view.density']));
  });

  it('builds the raw stored records as a tree, orphans in and $version out', () => {
    const { store } = make([
      ['view.density', 999],
      ['old.flag', 'kept'],
      [VERSION_RECORD, 3],
    ]);
    const first = store.stored();
    expect(first).toEqual({ view: { density: 999 }, old: { flag: 'kept' } });
    expect(store.stored()).toBe(first);
    store.set('name', 'doc');
    expect(store.stored()).not.toBe(first);
    expect(store.stored()).toEqual({ view: { density: 999 }, old: { flag: 'kept' }, name: 'doc' });
  });

  it('shows a branch over a record of the same name, and never writes into a record', () => {
    const held = { kept: true };
    const { store } = make([['x', held], ['x.y', 1]]);
    expect(store.stored()).toEqual({ x: { y: 1 } });
    expect(held).toEqual({ kept: true });
  });

  it('rebuilds the stored tree and notifies, with no changes, when only an orphan changes', () => {
    const backing = new Map<string, unknown>();
    const { store } = make([], backing);
    const peer = createMemoryAdapter(backing);
    const before = store.stored();
    const values = store.values();
    const heard: PrefChange[][] = [];
    store.subscribe((c) => heard.push(c));
    void peer.set('p.old.flag', 1);
    return vi.waitFor(() => {
      expect(store.stored()).toEqual({ old: { flag: 1 } });
      expect(store.stored()).not.toBe(before);
      expect(store.values()).toBe(values);
      expect(heard).toEqual([[]]);
    });
  });

  it('tells subscribers what changed, with the value readers now see', () => {
    const { store } = make();
    const heard: PrefChange[][] = [];
    const stop = store.subscribe((c) => heard.push(c));
    store.set('view.density', 999);
    stop();
    store.set('name', 'ignored');
    expect(heard).toEqual([[{ path: 'view.density', value: 288, origin: 'local' }]]);
  });

  it('tells the subscribers after one that throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { store } = make();
    const heard: PrefChange[][] = [];
    store.subscribe(() => {
      throw new Error('boom');
    });
    store.subscribe((c) => heard.push(c));
    expect(() => store.set('view.density', 2)).not.toThrow();
    expect(heard).toHaveLength(1);
    error.mockRestore();
  });

  it('hears a remote change through the cache', () => {
    const backing = new Map<string, unknown>();
    const { store } = make([], backing);
    const peer = createMemoryAdapter(backing);
    const heard: PrefChange[][] = [];
    store.subscribe((c) => heard.push(c));
    void peer.set('p.view.grid', false);
    return vi.waitFor(() => {
      expect(heard).toEqual([[{ path: 'view.grid', value: false, origin: 'remote' }]]);
      expect(store.get('view.grid')).toBe(false);
    });
  });

  it('ends notification when a subscriber closes the store', async () => {
    const { store } = make();
    store.subscribe(() => { void store.close(); });
    const later = vi.fn();
    const unsubscribe = store.subscribe(later);
    store.set('name', 'changed');
    expect(later).not.toHaveBeenCalled();
    unsubscribe();
    await store.close();
  });

  it('closes once when its storage closes it again while it sends', async () => {
    const memory = createMemoryAdapter();
    let store: PrefsStore<typeof SCHEMA> | undefined;
    let inner: Promise<boolean> | undefined;
    const storage = { ...memory, set: (key: string, value: unknown) => { inner = store?.close(); return memory.set(key, value); } };
    const onClose = vi.fn();
    store = createPrefsStore(SCHEMA, createRecordCache({ storage, prefix: 'p.' }), undefined, onClose);
    store.set('name', 'sent');
    const outer = store.close();
    expect(await outer).toBe(true);
    expect(inner).toBe(outer);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('stops hearing the cache after close', async () => {
    const { cache, store } = make();
    const heard: PrefChange[][] = [];
    store.subscribe((c) => heard.push(c));
    await store.close();
    cache.set('name', 'late');
    expect(heard).toEqual([]);
  });

  it('says it is closed, stops being writable, and warns once about a write that will not persist', async () => {
    const { store } = make();
    expect(store.closed).toBe(false);
    expect(store.writable).toBe(true);
    await store.close();
    expect(store.closed).toBe(true);
    expect(store.writable).toBe(false);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    store.set('name', 'late');
    store.reset('name');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/closed store.*"name"/);
    warn.mockRestore();
  });

  it('reads a write made after close', async () => {
    const { store } = make();
    store.get('name');
    store.stored();
    await store.close();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    store.set('name', 'late');
    warn.mockRestore();
    expect(store.get('name')).toBe('late');
    expect(store.stored()).toMatchObject({ name: 'late' });
  });

  it('exposes its schema', () => {
    expect(make().store.schema).toBe(SCHEMA);
  });

  it("keeps a leaf's identity when another leaf changes, whatever the validator returns", () => {
    const cache = createRecordCache({
      storage: createMemoryAdapter(),
      prefix: 'p.',
      initial: [['name', { a: 1 }]],
    });
    const store = createPrefsStore(SCHEMA, cache, {
      string: (stored) => (typeof stored === 'object' ? { ...(stored as object) } : stored),
    });
    const before = store.get('name');
    store.set('view.density', 100);
    expect(store.get('name')).toBe(before);
  });

  it('writes an infinity as a string and reads it back as the infinity', async () => {
    const schema = {
      name: 'T',
      children: { cap: { kind: 'number', name: 'Cap', description: '', default: 10, endless: 'max' } },
    } satisfies PrefGroup;
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.' });
    const store = createPrefsStore(schema, cache);
    store.set('cap', Infinity);
    await cache.flush();
    expect(recordValue(backing.get('p.cap'))).toBe('Infinity');
    expect(store.get('cap')).toBe(Infinity);
  });

  it('sends nothing written after close, even when flushed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.' });
    const store = createPrefsStore(SCHEMA, cache);
    await store.close();
    store.set('name', 'late');
    expect(await store.flush()).toBe(false);
    expect(backing.has('p.name')).toBe(false);
    expect(store.get('name')).toBe('late');
    warn.mockRestore();
  });

  it('passes through whether the flush landed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const failing = { ...createMemoryAdapter(), set: () => Promise.reject(new Error('quota')) };
    const ok = make();
    ok.store.set('name', 'doc');
    expect(await ok.store.flush()).toBe(true);
    const cache = createRecordCache({ storage: failing, prefix: 'p.' });
    const store = createPrefsStore(SCHEMA, cache);
    store.set('name', 'doc');
    expect(await store.flush()).toBe(false);
    warn.mockRestore();
  });

  it('writes an infinity inside a list as a string and reads it back', async () => {
    const schema = {
      name: 'T',
      children: {
        caps: { kind: 'list', name: 'Caps', description: '', default: [], item: { kind: 'number', name: 'Cap', description: '', default: 0, endless: 'max' } },
      },
    } satisfies PrefGroup;
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.' });
    const store = createPrefsStore(schema, cache);
    store.set('caps', [1, Infinity]);
    await cache.flush();
    expect(recordValue(backing.get('p.caps'))).toEqual([1, 'Infinity']);
    expect(store.get('caps')).toEqual([1, Infinity]);
  });

  it('writes an infinity in a dotted object field as a string and reads it back', async () => {
    const schema = {
      name: 'T',
      children: {
        pen: {
          kind: 'object', name: 'Pen', description: '', default: {},
          children: { 'nib.limit': { kind: 'number', name: 'Limit', description: '', default: 1, endless: 'max' } },
        },
      },
    } satisfies PrefGroup;
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.' });
    const store = createPrefsStore(schema, cache);
    store.set('pen', { nib: { limit: Infinity } });
    await cache.flush();
    expect(recordValue(backing.get('p.pen'))).toEqual({ nib: { limit: 'Infinity' } });
    expect(store.get('pen')).toEqual({ nib: { limit: Infinity } });
  });

  it('warns at open of a leaf that lacks a field its kind needs, at any depth, and keeps its value as stored', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bare = { kind: 'union', name: 'Fill', description: '', default: null, tag: 'type' } as unknown as PrefLeaf;
    const on: PrefLeaf = { kind: 'boolean', name: 'On', description: '', default: false, showIf: { path: 'mode', is: 'a' } };
    const schema: PrefGroup = {
      name: 'T',
      children: {
        fill: bare,
        mode: { kind: 'enum', name: 'Mode', description: '', default: 'a' } as unknown as PrefLeaf,
        size: { kind: 'number', name: 'Size', description: '', default: 1, scopes: [{ selector: 'mode' }] },
        pen: { kind: 'object', name: 'Pen', description: '', default: {}, children: { fill: bare, on } } as PrefLeaf,
      },
    };
    const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' });
    const store = createPrefsStore(schema, cache);
    const said = warn.mock.calls.map(([message]) => String(message));
    warn.mockRestore();
    expect(said.filter((message) => message.includes('with no `')).map((message) => message.split(';')[0])).toEqual([
      '[prefs] "fill" is a leaf of kind "union" with no `variants`',
      '[prefs] "mode" is a leaf of kind "enum" with no `options`',
      '[prefs] "pen.fill" is a leaf of kind "union" with no `variants`',
    ]);
    store.set('fill' as never, { type: 'solid' } as never);
    expect(store.get('fill' as never)).toEqual({ type: 'solid' });
  });

  it('stores a list and a map that declare no item as given, and warns at open', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const schema = {
      name: 'T',
      children: {
        tags: { kind: 'list', name: 'Tags', description: '', default: [] },
        named: { kind: 'map', name: 'Named', description: '', default: {} },
      },
    } as unknown as PrefGroup;
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.' });
    const store = createPrefsStore(schema, cache, { list: (v) => v, map: (v) => v });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"tags" is a list with no `item`'));
    store.set('tags' as never, ['a', 'b'] as never);
    store.set('named' as never, { a: 1 } as never);
    await cache.flush();
    expect(recordValue(backing.get('p.tags'))).toEqual(['a', 'b']);
    expect(recordValue(backing.get('p.named'))).toEqual({ a: 1 });
    warn.mockRestore();
  });

  it('holds nothing for an action leaf', () => {
    const schema = {
      name: 'T',
      children: {
        clear: { kind: 'action', name: 'Clear', description: '', default: undefined, run: () => {} },
        on: { kind: 'boolean', name: 'On', description: '', default: true },
      },
    } satisfies PrefGroup;
    const cache = createRecordCache({ storage: createMemoryAdapter(new Map()), prefix: 'p.' });
    const store = createPrefsStore(schema, cache);
    expect(store.values()).toEqual({ on: true });
  });

  it('writes an infinity inside a map as a string and reads it back', async () => {
    const schema = {
      name: 'T',
      children: {
        caps: { kind: 'map', name: 'Caps', description: '', default: {}, item: { kind: 'number', name: 'Cap', description: '', default: 0, endless: 'max' } },
      },
    } satisfies PrefGroup;
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.' });
    const store = createPrefsStore(schema, cache);
    store.set('caps', { a: 1, b: Infinity });
    await cache.flush();
    expect(recordValue(backing.get('p.caps'))).toEqual({ a: 1, b: 'Infinity' });
    expect(store.get('caps')).toEqual({ a: 1, b: Infinity });
  });

  it('writes an infinity inside an object, a union, and a list of objects as a string', async () => {
    const cap = { kind: 'number', name: 'Cap', description: '', default: 0, endless: 'max' } as const;
    const limits = { kind: 'object', name: 'Limits', description: '', default: {}, children: { cap } } as const;
    const schema = {
      name: 'T',
      children: {
        limits,
        shape: {
          kind: 'union',
          name: 'Shape',
          description: '',
          default: { type: 'open' } as { type: string; cap?: number },
          tag: 'type',
          variants: {
            open: { kind: 'object', name: 'Open', description: '', default: {}, children: {} },
            capped: { kind: 'object', name: 'Capped', description: '', default: { cap: 1 }, children: { cap } },
          },
        },
        rows: { kind: 'list', name: 'Rows', description: '', default: [], item: limits },
      },
    } satisfies PrefGroup;
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.' });
    const store = createPrefsStore(schema, cache);
    // A field the object does not declare is kept; it is passed as a variable, since the type names declared fields.
    const limited = { cap: Infinity, other: 1 };
    store.set('limits', limited);
    store.set('shape', { type: 'capped', cap: Infinity });
    store.set('rows', [{ cap: Infinity }]);
    await cache.flush();
    expect(recordValue(backing.get('p.limits'))).toEqual({ cap: 'Infinity', other: 1 });
    expect(recordValue(backing.get('p.shape'))).toEqual({ type: 'capped', cap: 'Infinity' });
    expect(recordValue(backing.get('p.rows'))).toEqual([{ cap: 'Infinity' }]);
    expect(store.get('limits')).toEqual({ cap: Infinity, other: 1 });
    expect(store.get('shape')).toEqual({ type: 'capped', cap: Infinity });
    expect(store.get('rows')).toEqual([{ cap: Infinity }]);
  });

  it('pins a clearable leaf set to undefined empty, and stores nothing for it once reset', async () => {
    const schema = {
      name: 'T',
      children: {
        script: {
          kind: 'enum',
          name: 'Script',
          description: '',
          default: undefined,
          clearable: true,
          options: [{ value: 'latin', label: 'Latin' }],
        },
      },
    } satisfies PrefGroup;
    localStorage.clear();
    const cache = createRecordCache({ storage: localStorageAdapter, prefix: 'u.' });
    const store = createPrefsStore(schema, cache);
    store.set('script', 'latin');
    store.set('script', undefined);
    expect(store.get('script')).toBeUndefined();
    expect(store.isSet('script')).toBe(true);
    store.reset('script');
    expect(store.isSet('script')).toBe(false);
    expect(store.unset().has('script')).toBe(true);
    await cache.flush();
    expect(localStorage.getItem('u.script')).toBeNull();
    await store.close();
  });

  it('builds its trees from keys every object inherits without touching the originals', () => {
    const probe = { kind: 'string', name: 'Probe', description: '', default: 'x' } as const;
    const schema = {
      name: 'T',
      children: { constructor: { name: 'C', children: { probe, name: probe } } },
    } satisfies PrefGroup;
    const cache = createRecordCache({
      storage: createMemoryAdapter(),
      prefix: 'p.',
      initial: [['__proto__.polluted', 1]],
    });
    const store = createPrefsStore(schema, cache);
    expect(store.values()).toEqual({ constructor: { probe: 'x', name: 'x' } });
    expect((Object as unknown as Record<string, unknown>).probe).toBeUndefined();
    const stored = store.stored();
    expect(Object.getPrototypeOf(stored)).toBe(Object.prototype);
    expect(Object.hasOwn(stored, '__proto__')).toBe(true);
  });
});
