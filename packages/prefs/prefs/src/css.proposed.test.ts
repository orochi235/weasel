import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { expect, it } from 'vitest';
import { pref } from '@weasel-js/prefs-schema';
import { prefsCss } from './css';
import { createPrefsStore } from './store';

it('writes a block for a value a closed list proposes while nothing is stored', () => {
  const schema = pref.group('Prefs', {
    mode: pref.enum('Mode', 'light', ['dark', 'light']),
    gap: pref.number('Gap', 4, { scopes: [{ selector: 'mode', overrides: { dark: 7 } }] }),
  });
  const store = createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' }));
  expect(store.get('gap', { at: { mode: 'dark' } })).toBe(7);
  expect(prefsCss(store)).toContain(":where(:root[data-mode='dark']) {\n  --mode: dark;\n  --gap: 7;\n}");
});
