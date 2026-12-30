import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { pref, type PrefGroup } from '@weasel-js/prefs-schema';
import { prefsCss } from './css';
import { createPrefsStore } from './store';

const OPTIONS = ['dark', 'dim', 'light', 'paper'] as const;
/** Dark and dim follow `night`, paper follows light. */
const schemaWith = (gap: object = {}): PrefGroup => ({
  name: 'Prefs',
  children: {
    mode: {
      kind: 'enum', name: 'Mode', description: '', default: 'dark',
      options: [
        { value: 'dark', label: 'Dark', parent: 'night' }, { value: 'dim', label: 'Dim', parent: 'dark' },
        { value: 'light', label: 'Light' }, { value: 'paper', label: 'Paper', parent: 'light' },
      ],
      groups: [{ value: 'night', label: 'Night' }],
    },
    gap: { ...pref.number('Gap', 4, { scopes: [{ selector: 'mode' }] }), ...gap },
  },
});

const make = (schema: PrefGroup, initial: [string, unknown][] = []) =>
  createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial }));

/** What the sheet sets `--gap` to while `mode` is `option`: its own block's, else the root's. */
const gapUnder = (css: string, option: string): string | undefined => {
  const gapIn = (head: string) => css.split('\n\n').find((block) => block.startsWith(`${head} {`))?.match(/--gap: (.*);/)?.[1];
  return gapIn(`:where(:root[data-mode='${option}'])`) ?? gapIn(':where(:root)');
};

describe('prefsCss over a selector with parents', () => {
  it("each option's block says what get reads there, and a group has no block", () => {
    const stores = [
      make(schemaWith(), [['gap', { $by: 'mode', $in: { night: 9, light: 2 }, $else: 6 }]]),
      make(schemaWith(), [['gap', { $by: 'mode', $in: { night: 9 } }]]),
      make(schemaWith({ scopes: [{ selector: 'mode', overrides: { night: 7, paper: 1 } }] }), [['gap', { $by: 'mode', $in: { night: 9 } }]]),
      make(schemaWith({ scopes: [{ selector: 'mode', overrides: { night: 7, paper: 1 } }] })),
    ];
    for (const store of stores) {
      const css = prefsCss(store);
      expect(OPTIONS.map((mode) => gapUnder(css, mode))).toEqual(OPTIONS.map((mode) => String(store.get('gap', { at: { mode } }))));
      expect(css).not.toContain('night');
    }
  });
});
