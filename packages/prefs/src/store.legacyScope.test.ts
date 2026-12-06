import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { type PrefGroup, PREF_ELSE } from '@weasel-js/prefs-schema';
import { recordValue } from './stamp';
import { createPrefsStore } from './store';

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
