import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { type PrefGroup, PREF_ELSE } from '@weasel-js/prefs-schema';
import { recordValue } from './stamp';
import { createPrefsStore } from './store';

const enumOf = (...values: string[]) => ({ kind: 'enum', name: 'E', description: '', default: values[0], options: values.map((value) => ({ value, label: value })) });
const byMode = (own: Record<string, unknown>) => ({ $by: 'mode', $in: own });
const at = (option: string, by = 'mode') => ({ at: { [by]: option } });

/** A store of `mode` (dark, light), `density` (compact, roomy), and `gap`, a number scoped by mode unless told otherwise. */
const make = (gap: object, stored?: unknown) => {
  const schema = {
    name: 'Test',
    children: {
      mode: enumOf('dark', 'light'),
      density: enumOf('compact', 'roomy'),
      gap: { kind: 'number', name: 'Gap', description: '', default: 8, scopes: [{ selector: 'mode' }], ...gap },
    },
  } as unknown as PrefGroup;
  const open = (initial: [string, unknown][]) => {
    const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial });
    return { cache, store: createPrefsStore(schema, cache) };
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
