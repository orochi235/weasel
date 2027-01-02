import { describe, expect, it } from 'vitest';
import { type PrefGroup, prefLeaves } from '@weasel-js/prefs-schema';
import { checkPrefScopes, prefSelectors } from './splitCheck';

const option = (value: string) => ({ value, label: value });
const leaf = (extra: object) => ({ name: 'x', description: '', ...extra });

const SCHEMA = {
  name: 'Test',
  children: {
    mode: leaf({ kind: 'enum', default: 'dark', options: [option('dark'), option('light')] }),
    size: leaf({ kind: 'enum', default: 's', options: [option('s'), option('m')], scopes: [{ selector: 'mode' }] }),
    script: leaf({ kind: 'enum', default: undefined, clearable: true, options: [option('super'), option('sub')] }),
    dash: leaf({ kind: 'enum', default: 'solid', options: [option('solid')], encoding: { read: () => 'solid', write: () => [] } }),
    on: leaf({ kind: 'boolean', default: true }),
    rule: leaf({ kind: 'separator', default: undefined, scopes: [{ selector: 'mode' }] }),
    good: leaf({ kind: 'number', default: 1, scopes: [{ selector: 'mode' }] }),
    bad: leaf({ kind: 'number', default: 1, scopes: [{ selector: 'mode' }, { selector: 'nowhere' }, { selector: 'on' }, { selector: 'script' }, { selector: 'dash' }, { selector: 'size' }, { selector: 'mode' }] }),
  },
} as unknown as PrefGroup;

describe('checkPrefScopes', () => {
  it('reports each entry that cannot be split by, with the leaf it is on, and nothing for a good list', () => {
    expect(checkPrefScopes(SCHEMA).map(({ code, at, path }) => [at, path, code])).toEqual([
      ['rule', undefined, 'valueless'],
      ['bad', 'nowhere', 'no-leaf'],
      ['bad', 'on', 'not-enum'],
      ['bad', 'script', 'clearable'],
      ['bad', 'dash', 'encoded'],
      ['bad', 'size', 'split'],
      ['bad', 'mode', 'twice'],
    ]);
  });
});

describe('a split value the schema writes', () => {
  const by = ($by: string, $in: object, rest?: object) => ({ $by, $in, ...rest });
  const problems = (extra: object) => checkPrefScopes({
    name: 'Test',
    children: {
      mode: leaf({ kind: 'enum', default: 'dark', options: [option('dark'), option('light')] }),
      density: leaf({ kind: 'enum', default: 'snug', options: [option('snug'), option('roomy')] }),
      gap: leaf({ kind: 'number', default: 1, scopes: [{ selector: 'mode' }, { selector: 'density' }], ...extra }),
    },
  } as unknown as PrefGroup).map(({ code, at, path }) => [at, path, code]);
  const again = by('mode', { dark: 1, light: by('density', { snug: by('mode', { dark: 2 }) }) });

  it('is reported where a branch meets one selector twice, wherever the schema writes it', () => {
    expect(problems({ defaultScope: again })).toEqual([['gap', 'mode', 'twice']]);
    expect(problems({ defaultScope: by('mode', {}, { $else: by('mode', { dark: 2 }) }) })).toEqual([['gap', 'mode', 'twice']]);
    expect(problems({ auto: { value: again } })).toEqual([['gap', 'mode', 'twice']]);
    const proposing = (value: unknown) => ({ scopes: [{ selector: 'mode' }, { selector: 'density', overrides: { snug: value } }] });
    expect(problems(proposing(by('density', { snug: 2 })))).toEqual([['gap', 'density', 'twice']]);
    expect(problems(proposing(by('mode', { dark: 2 })))).toEqual([['gap', 'mode', 'twice']]);
  });

  it('is reported where it is split by a selector the scopes do not name', () => {
    const theme = by('theme', { a: 2 });
    expect(problems({ auto: { value: theme } })).toEqual([['gap', 'theme', 'default']]);
    expect(problems({ scopes: [{ selector: 'mode', overrides: { light: theme } }] })).toEqual([['gap', 'theme', 'default']]);
  });

  it('may meet one selector on two sibling branches, and be proposed split by an inner one', () => {
    const inner = by('density', { snug: 2 });
    expect(problems({ defaultScope: by('mode', { dark: inner, light: inner }) })).toEqual([]);
    expect(problems({ scopes: [{ selector: 'mode', overrides: { light: inner } }, { selector: 'density' }] })).toEqual([]);
  });
});

describe('a selector that can be auto', () => {
  const schemaWith = (auto: object) => ({
    name: 'Test',
    children: {
      mode: leaf({ kind: 'enum', default: 'dark', options: [option('dark'), option('light')], auto }),
      ink: leaf({ kind: 'color', default: '#000000', scopes: [{ selector: 'mode' }] }),
    },
  }) as unknown as PrefGroup;

  it('is refused where its auto value is none of its options, and accepted where it is one', () => {
    expect(checkPrefScopes(schemaWith({ on: true })).map(({ code, path }) => [path, code])).toEqual([['mode', 'auto']]);
    expect(prefSelectors(prefLeaves(schemaWith({ on: true })))).toEqual(new Map());
    expect(checkPrefScopes(schemaWith({ on: true, value: 'light' }))).toEqual([]);
    expect([...prefSelectors(prefLeaves(schemaWith({ value: 'light' })))]).toEqual([['mode', ['dark', 'light']]]);
  });
});

describe('prefSelectors', () => {
  it('holds the options of each leaf that can be split by, and no other', () => {
    expect([...prefSelectors(prefLeaves(SCHEMA))]).toEqual([['mode', ['dark', 'light']]]);
  });
});
