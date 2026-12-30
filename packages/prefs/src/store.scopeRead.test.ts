import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { type PrefGroup, PREF_ELSE } from '@weasel-js/prefs-schema';
import { recordValue } from './stamp';
import { createPrefsStore, type PrefChange } from './store';

const option = (value: string) => ({ value, label: value });
const enumOf = (values: string[], scopes?: { selector: string }[]) => ({
  kind: 'enum' as const, name: 'E', description: '', default: values[0]!, options: values.map(option), ...(scopes ? { scopes } : {}),
});

const make = (schema: PrefGroup, initial: [string, unknown][] = []) => {
  const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial });
  return { cache, store: createPrefsStore(schema, cache) };
};

describe('a value stored split by a selector no pref declares any longer', () => {
  const schema = {
    name: 'Test',
    children: {
      mode: enumOf(['dark', 'light']),
      density: enumOf(['compact', 'roomy']),
      gap: { kind: 'number', name: 'Gap', description: '', default: 4, scopes: [{ selector: 'density' }] },
    },
  } satisfies PrefGroup;

  it('reads by that selector until its first write, which keeps what it read as the shared value', () => {
    const { store, cache } = make(schema, [['gap', { $by: 'mode', $in: { dark: 12, light: 8 } }]]);
    expect(store.get('gap')).toBe(12);
    store.set('mode', 'light');
    expect(store.get('gap')).toBe(8);
    store.set('mode', 'dark');
    store.set('gap', 5);
    expect(recordValue(cache.get('gap'))).toEqual({ $by: 'density', $in: { compact: 5 }, [PREF_ELSE]: 12 });
  });
});

describe('a selector that still holds a value stored split before its scopes were removed', () => {
  const schema = {
    name: 'Test',
    children: {
      mode: enumOf(['dark', 'light']),
      style: enumOf(['plain', 'bold']),
      gap: { kind: 'number', name: 'Gap', description: '', default: 4, scopes: [{ selector: 'mode' }] },
      pad: { kind: 'number', name: 'Pad', description: '', default: 0, scopes: [{ selector: 'style' }] },
    },
  } satisfies PrefGroup;

  it('selects the option it reads as, for reads and writes of what it splits', () => {
    const { store, cache } = make(schema, [
      ['style', { $by: 'mode', $in: { dark: 'bold', light: 'plain' } }],
      ['pad', { $by: 'style', $in: { plain: 1, bold: 2 } }],
    ]);
    expect(store.get('style')).toBe('bold');
    expect(store.get('pad')).toBe(2);
    store.set('pad', 9);
    expect(recordValue(cache.get('pad'))).toEqual({ $by: 'style', $in: { plain: 1, bold: 9 } });
    store.set('mode', 'light');
    expect(store.get('pad')).toBe(1);
  });

  it('uses the hypothetical selector member for both weighted reads and writes', () => {
    const { store } = make(schema, [
      ['style', { $by: 'mode', $in: { dark: 'bold', light: 'plain' } }],
      ['pad', { $by: 'style', $in: { plain: 1, bold: 2 } }],
    ]);
    const weights = { mode: { light: 1 } };
    expect(store.get('style', { weights })).toBe('plain');
    expect(store.get('style', { at: {}, weights })).toBe('plain');
    expect(store.get('pad', { weights })).toBe(1);
    expect(store.get('pad', { weights: { ...weights, style: { plain: 1, bold: 3 } } })).toBe(1.75);
    expect(store.get('style', { at: { style: 'bold' }, weights })).toBe('bold');
    const at = { mode: 'light' };
    store.set('pad', 9, { at });
    expect(store.get('pad', { at })).toBe(9);
    expect(store.get('pad')).toBe(2);
  });

  it('tells subscribers a change to the selector its scope is split by changes what it splits', () => {
    const { store } = make(schema, [
      ['style', { $by: 'mode', $in: { dark: 'bold', light: 'plain' } }],
      ['pad', { $by: 'style', $in: { plain: 1, bold: 2 } }],
    ]);
    const heard: PrefChange[] = [];
    store.subscribe((changes) => heard.push(...changes));
    store.set('mode', 'light');
    expect(heard.map((c) => [c.path, c.value])).toEqual(expect.arrayContaining([['style', 'plain'], ['pad', 1]]));
  });
});

describe('two selectors each split by the other', () => {
  it('reads each at the option what it splits goes by', () => {
    const schema = {
      name: 'Test',
      children: {
        a: enumOf(['light', 'dark']),
        b: enumOf(['light', 'dark']),
        pad: { kind: 'number', name: 'Pad', description: '', default: 0, scopes: [{ selector: 'a' }] },
      },
    } satisfies PrefGroup;
    const { store } = make(schema, [['pad', { $by: 'a', $in: { light: 1, dark: 2 } }]]);
    store.set('a', { $by: 'b', $in: { light: 'dark', dark: 'dark' } });
    store.set('b', { $by: 'a', $in: { light: 'dark', dark: 'light' } });
    const read = store.get('a');
    expect(store.get('a', { at: {} })).toBe(read);
    for (const path of ['a', 'b', 'pad'] as const) expect(store.get(path, { weights: {} })).toBe(store.get(path));
    expect(store.values().a).toBe(read);
    expect(store.values({ at: {} }).a).toBe(read);
    expect(store.get('pad')).toBe(read === 'light' ? 1 : 2);
  });
});

describe('a tie among weighted options', () => {
  it('goes to the option the selector lists first, an integer-like one too', () => {
    const schema = {
      name: 'Test',
      children: {
        size: enumOf(['2', '1']),
        label: { kind: 'string', name: 'Label', description: '', default: '', scopes: [{ selector: 'size' }] },
      },
    } satisfies PrefGroup;
    const { store } = make(schema, [['label', { $by: 'size', $in: { 2: 'two', 1: 'one' } }]]);
    expect(store.get('label', { weights: { size: { 1: 0.5, 2: 0.5 } } })).toBe('two');
  });
});

describe('a value a closed scope proposes for an option', () => {
  it('reads repaired, as the same value stored for that option does', () => {
    const schema = {
      name: 'Test',
      children: {
        mode: enumOf(['dark', 'light']),
        gap: { kind: 'number', name: 'Gap', description: '', default: 4, max: 10, scopes: [{ selector: 'mode', overrides: { dark: 20 } }] },
      },
    } satisfies PrefGroup;
    expect(make(schema).store.get('gap')).toBe(10);
    expect(make(schema, [['gap', { $by: 'mode', $in: {}, [PREF_ELSE]: 4 }]]).store.get('gap')).toBe(10);
    expect(make(schema, [['gap', { $by: 'mode', $in: { dark: 20 } }]]).store.get('gap')).toBe(10);
  });
});

describe('a selector holding no option', () => {
  it('reads the shared value, even beside an option named "undefined"', () => {
    const schema = {
      name: 'Test',
      children: {
        sel: { kind: 'enum', name: 'S', description: '', default: undefined, options: [option('undefined'), option('b')] },
        label: { kind: 'string', name: 'Label', description: '', default: '', scopes: [{ selector: 'sel' }] },
      },
    } satisfies PrefGroup;
    const { store } = make(schema, [['label', { $by: 'sel', $in: { undefined: 'own' }, [PREF_ELSE]: 'shared' }]]);
    expect(store.get('label')).toBe('shared');
  });
});

it('keeps both contributions when a nested blend has no document selection', () => {
  const schema: PrefGroup = {
    name: '', admits: ['document'], children: {
      mode: enumOf(['dark', 'light']),
      gap: {
        kind: 'number', name: '', description: '', default: 10,
        scopes: [{ selector: 'mode' }, { selector: 'document' }],
        defaultScope: { $by: 'mode', $in: { dark: { $by: 'document', $in: { one: 50 } }, light: 30 } },
      },
    },
  };
  const { store } = make(schema);
  expect(store.get('gap', { weights: { mode: { dark: 1, light: 1 } } })).toBe(20);
});

it('blends each requested option once when its selector lists duplicates', () => {
  const schema: PrefGroup = {
    name: '', children: {
      mode: enumOf(['dark', 'dark', 'light']),
      gap: {
        kind: 'number', name: '', description: '', default: 10,
        scopes: [{ selector: 'mode' }],
        defaultScope: { $by: 'mode', $in: { dark: 10, light: 40 } },
      },
    },
  };
  const { store } = make(schema);
  expect(store.get('gap', { weights: { mode: { dark: 1, light: 1 } } })).toBe(25);
});
