import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it, vi } from 'vitest';
import { type PrefGroup, PREF_ELSE } from '@weasel-js/prefs-schema';
import { recordValue } from './stamp';
import { createPrefsStore } from './store';

const enumOf = (...values: string[]) => ({ kind: 'enum', name: 'E', description: '', default: values[0], options: values.map((value) => ({ value, label: value })) });
const byMode = (own: Record<string, unknown>) => ({ $by: 'mode', $in: own });
const at = (option: string, by = 'mode') => ({ at: { [by]: option } });

/** A store of `mode` (dark, light), `density` (compact, roomy), and `gap`, a number scoped by mode unless told otherwise. */
const make = (gap: object, stored?: unknown, extra: object = {}, layered = false) => {
  const schema = {
    name: 'Test',
    admits: ['document'],
    children: {
      mode: enumOf('dark', 'light'),
      density: enumOf('compact', 'roomy'),
      ...extra,
      gap: { kind: 'number', name: 'Gap', description: '', default: 8, scopes: [{ selector: 'mode' }], ...gap },
    },
  } as unknown as PrefGroup;
  const open = (initial: [string, unknown][]) => {
    const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial });
    const store = createPrefsStore(schema, layered ? { layers: [
      { name: 'user', cache },
      { name: 'defaults', cache: createRecordCache({ storage: createMemoryAdapter(), prefix: '' }), readOnly: true },
    ] } : cache);
    return { cache, store };
  };
  const first = open(stored === undefined ? [] : [['gap', stored]]);
  /** The same schema over what JSON storage would hold now. */
  const reopened = () => open(JSON.parse(JSON.stringify(first.cache.entries())) as [string, unknown][]).store;
  return { ...first, reopened };
};

describe('a stored scope the schema no longer has the selector of', () => {
  it('reads as nothing stored: Auto where the leaf starts so, and as unset', () => {
    const { store } = make({ default: 10, auto: { on: true, value: 40 } }, { $by: 'theme', $in: { a: 9 } });
    expect([store.get('gap'), store.isAuto('gap'), store.isSet('gap'), store.isAtReset('gap')]).toEqual([40, true, false, true]);
    store.set('gap', 5, at('light'));
    expect([store.get('gap', at('light')), store.get('gap')]).toEqual([5, 40]);
  });
});

describe('a stored member of an option the selector no longer has', () => {
  it('counts for nothing when the last readable value is cleared', () => {
    const { store } = make({ clearable: true }, byMode({ light: 5, classic: 7 }));
    store.set('gap', undefined, at('light'));
    expect(store.get('gap', at('light'))).toBeUndefined();
  });

  it('goes at the next write', () => {
    const { store, cache } = make({}, { ...byMode({ light: 5, classic: 7 }), [PREF_ELSE]: 3 });
    store.set('gap', 6);
    expect(recordValue(cache.get('gap'))).toEqual({ ...byMode({ light: 5, dark: 6 }), [PREF_ELSE]: 3 });
  });
});

describe('a value a closed list proposes that is itself split', () => {
  const split = (own: Record<string, unknown>) => ({ $by: 'density', $in: own });

  it('repairs each alternative, and tells subscribers when the selector only it is split by changes', () => {
    const { store } = make({ max: 20, scopes: [{ selector: 'mode', overrides: { dark: split({ compact: 2, roomy: 99 }) } }] });
    const heard: string[] = [];
    store.subscribe((changes) => heard.push(...changes.map((c) => `${c.path} ${c.value}`)));
    expect(store.get('gap')).toBe(2);
    store.set('density', 'roomy');
    expect(store.get('gap')).toBe(20);
    expect(heard).toEqual(['density roomy', 'gap 20']);
  });

  it('reads as the default where it is split by the selector it is proposed for, or one outside it', () => {
    const { store } = make({ scopes: [
      { selector: 'mode', overrides: { dark: split({}), light: byMode({}) } },
      { selector: 'density', overrides: { compact: byMode({}) } },
    ] });
    expect([store.get('gap'), store.get('gap', at('light'))]).toEqual([8, 8]);
  });
});

describe('an option JSON storage could lose', () => {
  it('keeps an infinity the closed list proposes beside the option written', () => {
    const { store, reopened } = make({ endless: 'max', scopes: [
      { selector: 'mode', overrides: { dark: { $by: 'density', $in: { compact: 2, roomy: Infinity } } } }, { selector: 'density' },
    ] });
    store.set('gap', 3);
    expect(store.get('gap', at('roomy', 'density'))).toBe(Infinity);
    expect(reopened().get('gap', at('roomy', 'density'))).toBe(Infinity);
  });

  const emptyLight = { on: true, value: { ...byMode({ light: null }), [PREF_ELSE]: 8 } };

  it('keeps an option Auto holds empty, once pinned and once another is set', () => {
    const pinned = make({ default: 4, clearable: true, auto: emptyLight });
    pinned.store.setAuto('gap', false);
    const edited = make({ default: 4, clearable: true, auto: emptyLight });
    edited.store.set('gap', 5);
    for (const { store, reopened } of [pinned, edited]) {
      for (const s of [store, reopened()]) expect(s.get('gap', at('light'))).toBeUndefined();
    }
    expect(edited.reopened().get('gap')).toBe(5);
  });

  it('keeps an option empty where the default is none, though the leaf is not clearable', () => {
    const { store, reopened } = make({ kind: 'enum', options: [{ value: 'a', label: 'A' }], encoding: { read: (v: unknown) => v, write: (v: unknown) => v }, default: undefined, auto: { on: true, value: { ...byMode({ light: undefined }), [PREF_ELSE]: 'a' } } });
    store.setAuto('gap', false);
    for (const s of [store, reopened()]) expect([s.get('gap'), s.get('gap', at('light'))]).toEqual(['a', undefined]);
  });

  it('stores no paint as the value it is', () => {
    const { store, reopened } = make({ kind: 'paint', default: { color: '#ff0000' }, clearable: true, auto: { on: true, value: byMode({ light: null, dark: { color: '#00ff00' } }) } });
    store.setAuto('gap', false);
    for (const s of [store, reopened()]) expect(s.get('gap', at('light'))).toBeNull();
  });

  it('keeps an option of a paint empty, apart from no paint and the shared value', () => {
    const [red, green] = ['#ff0000', '#00ff00'].map((color) => ({ fill: 'solid', color }));
    const paint = { kind: 'paint', default: undefined, auto: { on: true, value: { ...byMode({ light: undefined, dark: null }), [PREF_ELSE]: red } } };
    const { store, reopened } = make(paint);
    store.setAuto('gap', false);
    for (const s of [store, reopened()]) {
      expect([s.get('gap', at('light')), s.get('gap', at('dark'))]).toEqual([undefined, null]);
      expect((s.scope('gap') as { $in: object }).$in).toEqual({ light: undefined, dark: null });
    }
    const pinned = make({ kind: 'paint', default: red, clearable: true });
    pinned.store.set('gap', undefined);
    pinned.store.set('gap', green, at('light'));
    for (const s of [pinned.store, pinned.reopened()]) {
      expect([s.get('gap', at('light')), s.get('gap', at('dark'))]).toEqual([green, undefined]);
    }
  });

  it('leaves the other options of an empty pin empty when one is written', () => {
    const { store, reopened } = make({ clearable: true });
    store.set('gap', undefined);
    store.set('gap', 5);
    for (const s of [store, reopened()]) expect([s.get('gap'), s.get('gap', at('light'))]).toEqual([5, undefined]);
    store.set('gap', undefined);
    expect([store.get('gap'), store.get('gap', at('light'))]).toEqual([undefined, undefined]);
  });
});

describe('clearing the last option of a closed scope', () => {
  const clearBoth = (overrides: unknown) => {
    const made = make({ default: undefined, clearable: true, scopes: [{ selector: 'mode', overrides }] }, byMode({ dark: 1, light: 2 }));
    made.store.set('gap', undefined, at('light'));
    made.store.set('gap', undefined);
    return made;
  };

  it('stores nothing where the list names options without proposing a value', () => {
    const { store, cache } = clearBoth(['dark', 'light']);
    expect([store.isSet('gap'), cache.has('gap')]).toEqual([false, false]);
  });

  it('keeps the record where the list proposes one', () => {
    const { store, cache } = clearBoth({ dark: 3, light: 4 });
    expect([store.isSet('gap'), recordValue(cache.get('gap'))]).toEqual([true, byMode({})]);
  });
});

describe('a write to a pref whose scopes the schema refuses in part', () => {
  const extra = {
    layout: { ...enumOf('list', 'grid'), clearable: true },
    on: { kind: 'boolean', name: 'On', description: '', default: true },
  };

  it.each([
    ['a clearable selector', ['layout']],
    ['a boolean one', ['on']],
    ['a refused one beside one it takes', ['on', 'mode']],
    ['one listed twice', ['mode', 'mode']],
  ])('reads back what was written: %s', (_, selectors) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { store, reopened } = make({ scopes: selectors.map((selector) => ({ selector })) }, undefined, extra);
    store.set('gap', 5);
    store.set('gap', 6);
    expect([store.get('gap'), reopened().get('gap')]).toEqual([6, 6]);
    if (selectors.includes('mode')) expect(store.get('gap', at('light'))).toBe(8);
    warn.mockRestore();
  });

  it('warns of a whole value split by a selector the schema lacks, and keeps what it held', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { store } = make({}, 5);
    store.set('gap', { $by: 'theme', $in: { a: 9 } });
    expect(store.get('gap')).toBe(5);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});

it('clears a nested default independently of a proposal for the same option', () => {
  const { store } = make({
    defaultScope: byMode({ dark: { $by: 'density', $in: { compact: 7, roomy: 11 } } }),
    scopes: [
      { selector: 'mode', overrides: { dark: { $by: 'density', $in: { compact: 2, roomy: 4 } } } },
      { selector: 'density' },
    ],
  });
  expect(store.get('gap')).toBe(7);
  store.set('gap', 5);
  store.set('gap', undefined);
  expect([store.get('gap'), store.get('gap', at('roomy', 'density'))]).toEqual([8, 11]);
});

it('reads uncovered auto options as empty and pins them at the pinned default when required', async () => {
  const { store } = make({ auto: { on: true, value: byMode({ dark: 3 }) } });
  try {
    expect(store.get('gap', at('dark'))).toBe(3);
    expect(store.get('gap', at('light'))).toBeUndefined();
    expect(store.values(at('light')).gap).toBeUndefined();
    expect(store.get('gap', { weights: { mode: { light: 1 } } })).toBeUndefined();
    store.setAuto('gap', false);
    expect(store.get('gap', at('light'))).toBe(8);
  } finally {
    await store.close();
  }
});

it('keeps returned scopes and value trees stable and protected from edits', async () => {
  const { store } = make({ scopes: [{ selector: 'mode' }, { selector: 'density' }] },
    byMode({ dark: { $by: 'density', $in: { compact: 4 } }, light: 6 }));
  try {
    const scope = store.scope('gap')!;
    const read = at('light');
    expect(scope).toBe(store.scopes().get('gap'));
    expect(Object.isFrozen(scope)).toBe(true);
    expect(Object.isFrozen(scope.$in)).toBe(true);
    expect(Object.isFrozen(scope.$in.dark)).toBe(true);
    expect(Object.isFrozen(store.stored())).toBe(true);
    const values = store.values(read);
    expect(values).toBe(store.values(read));
    expect(() => { values.gap = 50; }).toThrow(TypeError);
    expect(store.get('gap', read)).toBe(6);
  } finally {
    await store.close();
  }
});

it.each(['Infinity', '-Infinity', Infinity, -Infinity, { $infinity: 1 }, { $infinity: 0, value: { $infinity: -1 } }])('round-trips encoded %s through JSON storage', async (value) => {
  const { store, reopened } = make({ encoding: { read: (stored: unknown) => stored, write: (shown: unknown) => shown } });
  try {
    store.set('gap', value, at('light'));
    expect(store.get('gap', at('light'))).toEqual(value);
    const other = reopened();
    try {
      expect(other.get('gap', at('light'))).toEqual(value);
    } finally {
      await other.close();
    }
  } finally {
    await store.close();
  }
});

it.each([false, true])('round-trips marker-shaped preference values (layered %s)', async (layered) => {
  const marker = { $empty: true };
  const encoded = { kind: 'boolean', default: false, encoding: { read: (value: unknown) => value, write: (value: unknown) => value } };
  for (const leaf of [encoded, { kind: 'map', default: {}, clearable: true }]) {
    for (const scoped of [false, true]) {
      const { store, reopened } = make({ ...leaf, ...(scoped ? {} : { scopes: undefined }) }, undefined, {}, layered);
      store.set('gap', marker, scoped ? at('light') : undefined);
      const reloaded = reopened();
      try {
        expect(reloaded.get('gap', at('light'))).toEqual(marker);
      } finally {
        await reloaded.close();
        await store.close();
      }
    }
  }
});

it('reads marker-shaped defaults and proposed values as encoded preference values', () => {
  const marker = { $empty: true };
  const leaf = { kind: 'boolean', default: false, encoding: { read: (value: unknown) => value, write: (value: unknown) => value } };
  const defaults = make({ ...leaf, defaultScope: byMode({ light: marker }) }).store;
  expect(defaults.get('gap', at('light'))).toEqual(marker);
  const proposed = make({ ...leaf, scopes: [{ selector: 'mode', overrides: { light: marker } }] }).store;
  expect(proposed.get('gap', at('light'))).toEqual(marker);
});

it.each([undefined, byMode({})])('refreshes ordinary reads after a scoped override list is replaced', (stored) => {
  const scope = { selector: 'mode', overrides: { dark: 8 } };
  const { store } = make({ scopes: [scope] }, stored);
  expect(store.get('gap')).toBe(8);
  scope.overrides = { dark: 12 };
  expect([store.get('gap'), store.values().gap, store.get('gap', at('dark'))]).toEqual([12, 12, 12]);
});

it('returns a held scoped tree after reading other selections', () => {
  const { store } = make({ scopes: [{ selector: 'document' }] }, undefined, {});
  const held = store.values(at('original', 'document'));
  for (let i = 0; i < 32; i++) store.values(at(String(i), 'document'));
  expect(store.values(at('original', 'document'))).toBe(held);
});

it.each([false, true])('preserves stored null for an encoded scope with clearable=%s', (clearable) => {
  const { store, reopened } = make({
    ...enumOf('System'),
    default: undefined,
    clearable,
    encoding: { read: (held: unknown) => held === null ? 'System' : undefined, write: () => null },
  });
  store.set('gap', null, at('dark'));
  store.set('gap', undefined, at('light'));
  for (const s of [store, reopened()]) {
    expect([s.get('gap', at('dark')), s.get('gap', at('light'))]).toEqual([null, undefined]);
  }
});

it('reads the default for an unreadable proposal before and after an option write', () => {
  const { store } = make({
    default: 10,
    scopes: [{ selector: 'mode', overrides: { dark: { $by: 'retired', $in: {}, $else: 30 } } }],
  }, byMode({}));
  expect(store.get('gap', at('dark'))).toBe(10);
  store.set('gap', 12, at('light'));
  expect(store.get('gap', at('dark'))).toBe(10);
});
