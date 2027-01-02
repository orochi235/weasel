import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { prefJudge, prefReader, type PrefGroup } from '@weasel-js/prefs-schema';
import { runPrefsMigrations } from './migrate';
import { createPrefsStore } from './store';
import { emptyRecord } from './stamp';

const SCHEMA = {
  name: 'Test',
  children: {
    // Clearable, starts auto with no `auto.value`: no record reads as Auto.
    mode: { kind: 'enum', name: 'Mode', description: '', default: undefined, clearable: true, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], auto: { on: true } },
    // Clearable, starts auto at 12.
    size: { kind: 'number', name: 'Size', description: '', default: undefined, clearable: true, auto: { on: true, value: 12 } },
    // Clearable with a default: no record reads 8.
    gap: { kind: 'number', name: 'Gap', description: '', default: 8, clearable: true },
    // Not clearable: writing nothing still returns it to its default.
    count: { kind: 'number', name: 'Count', description: '', default: 3 },
  },
} as unknown as PrefGroup;

const open = (backing = new Map<string, unknown>()) =>
  createPrefsStore(SCHEMA, createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.', initial: [...backing].map(([key, value]) => [key.slice(2), value]) }), undefined, undefined, 1);

describe('a prefs store pins a clearable leaf empty', () => {
  it('keeps an auto-starting clearable leaf empty and pinned once Auto turns off', async () => {
    const backing = new Map<string, unknown>();
    const store = open(backing);
    store.setAuto('mode' as never, false);
    expect(store.isAuto('mode' as never)).toBe(false);
    expect(store.get('mode' as never)).toBeUndefined();
    expect(store.isSet('mode' as never)).toBe(true);
    await store.flush();
    const again = open(backing);
    expect(again.isAuto('mode' as never)).toBe(false);
    expect(again.get('mode' as never)).toBeUndefined();
  });

  it('keeps an empty Auto value when the pinned default is a number', () => {
    const schema = { name: 'Test', children: {
      gap: { kind: 'number', name: 'Gap', description: '', default: 8, clearable: true, auto: { on: true } },
    } } as const satisfies PrefGroup;
    const store = createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' }));
    expect(store.get('gap')).toBeUndefined();
    store.setAuto('gap', false);
    expect(store.get('gap')).toBeUndefined();
    expect(store.isAuto('gap')).toBe(false);
  });

  it('pins a clearable leaf that starts auto empty when it is set to nothing, and reset returns it to Auto', () => {
    const store = open();
    expect(store.get('size' as never)).toBe(12);
    store.set('size' as never, undefined as never);
    expect(store.isAuto('size' as never)).toBe(false);
    expect(store.get('size' as never)).toBeUndefined();
    store.reset('size');
    expect(store.isAuto('size' as never)).toBe(true);
    expect(store.get('size' as never)).toBe(12);
  });

  it('reads a cleared leaf with a default as empty, not its default', () => {
    const store = open();
    store.set('gap' as never, undefined as never);
    expect(store.get('gap' as never)).toBeUndefined();
    store.reset('gap');
    expect(store.get('gap' as never)).toBe(8);
  });

  it('still stores nothing for a leaf that is not clearable', () => {
    const store = open();
    store.set('count' as never, 5 as never);
    store.set('count' as never, undefined as never);
    expect(store.isSet('count' as never)).toBe(false);
    expect(store.get('count' as never)).toBe(3);
  });

  it('leaves an empty pin out of stored(), and reads one on a leaf that is not clearable as nothing stored', () => {
    const backing = new Map<string, unknown>([['p.count', emptyRecord(1)]]);
    const store = open(backing);
    store.set('gap' as never, undefined as never);
    expect(store.stored()).toEqual({});
    expect(store.isSet('count' as never)).toBe(false);
    expect(store.get('count' as never)).toBe(3);
  });

  it('carries an empty pin through a migration, renamed where the migration renames it', () => {
    const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: [['old', emptyRecord(0)], ['kept', emptyRecord(0)]] });
    runPrefsMigrations(cache, [(_records, _auto, empty) => {
      if (empty?.delete('old')) empty.add('gap');
    }]);
    expect(cache.has('old')).toBe(false);
    expect(cache.get('gap')).toEqual(emptyRecord(1));
    expect(cache.get('kept')).toEqual(emptyRecord(1));
  });
});

describe('a scoped leaf written while it holds nothing, or cleared to nothing', () => {
  const at = (mode: string) => ({ at: { mode } }) as never;
  const split = { $by: 'mode', $in: { light: 4, dark: 8 } };
  const schemaOf = (gap: object) => ({
    name: 'Test',
    children: {
      mode: { kind: 'enum', name: 'Mode', description: '', default: 'light', options: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] },
      gap: { kind: 'number', name: 'Gap', description: '', scopes: [{ selector: 'mode' }], ...gap },
    },
  }) as unknown as PrefGroup;
  const openOver = (gap: object, backing = new Map<string, unknown>()) =>
    createPrefsStore(schemaOf(gap), createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.', initial: [...backing].map(([key, value]) => [key.slice(2), value]) }));
  const GAP = 'gap' as never;

  it('leaves the other options empty when one is set while Auto gives no value', () => {
    const store = openOver({ default: undefined, clearable: true, auto: { on: true }, defaultScope: split });
    store.set(GAP, 9 as never, at('dark'));
    expect(store.get(GAP, at('dark'))).toBe(9);
    expect(store.get(GAP, at('light'))).toBeUndefined();
  });

  it('keeps the split default of the other options where the leaf no longer may be empty', () => {
    const store = openOver({ default: 1, defaultScope: split }, new Map([['p.gap', emptyRecord(0)]]));
    expect(store.get(GAP, at('dark'))).toBe(8);
    store.set(GAP, 5 as never, at('light'));
    expect(store.get(GAP, at('light'))).toBe(5);
    expect(store.get(GAP, at('dark'))).toBe(8);
  });

  it('stays empty, across a reopen, once its last value is cleared', async () => {
    const leaf = { default: undefined, clearable: true, defaultScope: { $by: 'mode', $in: { dark: 8 } } };
    const backing = new Map<string, unknown>();
    const store = openOver(leaf, backing);
    store.set(GAP, undefined as never, at('dark'));
    expect(store.get(GAP, at('dark'))).toBeUndefined();
    await store.flush();
    const again = openOver(leaf, backing);
    expect(again.get(GAP, at('dark'))).toBeUndefined();
    again.reset('gap');
    expect(again.get(GAP, at('dark'))).toBe(8);
  });
});

it('pins an enum with no default empty when its Auto turns off, across a reopen', async () => {
  const schema = { name: 'Test', children: {
    mode: { kind: 'enum', name: 'Mode', description: '', default: undefined, options: [{ value: 'a', label: 'A' }], auto: { on: true } },
  } } as const satisfies PrefGroup;
  const backing = new Map<string, unknown>();
  const openMode = () => createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.', initial: [...backing].map(([key, value]) => [key.slice(2), value]) }));
  const store = openMode();
  store.setAuto('mode', false);
  expect(store.isAuto('mode')).toBe(false);
  expect(store.get('mode')).toBeUndefined();
  await store.flush();
  expect(openMode().isAuto('mode')).toBe(false);
});

it('uses a clearable scoped default only while the value is unset', () => {
  const base = { kind: 'enum', name: '', description: '', default: undefined } as const;
  const options = [{ value: 'a', label: 'A' }];
  const mode = { ...base, default: 'dark', options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }] };
  const leaf = { ...base, options, clearable: true, scopes: [{ selector: 'mode' }], defaultScope: { $by: 'mode', $in: { dark: 'a' } } } as const;
  const encoded = {
    ...leaf, defaultScope: { $by: 'mode', $in: { dark: 'stored-a' } },
    encoding: { read: (value: unknown) => value === 'stored-a' ? 'a' : undefined, write: () => 'stored-a' },
  };
  const schema = { name: '', children: { mode, plain: leaf, encoded } } satisfies PrefGroup;
  const store = createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: [] }));
  for (const path of ['plain', 'encoded'] as const) {
    expect(store.get(path)).toBe(path === 'encoded' ? 'stored-a' : 'a');
    expect(prefJudge(schema, prefReader(schema, {}))({ path, is: 'a' }, 'showIf')).toBe(true);
    expect(prefJudge(schema, prefReader(schema, { mode: 'light' }))({ path, is: null }, 'showIf')).toBe(true);
    store.set(path, undefined);
    expect(store.get(path)).toBeUndefined();
    expect(prefJudge(schema, prefReader(schema, store.values()))({ path, is: null }, 'showIf')).toBe(true);
  }
});
