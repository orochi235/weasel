import { describe, expect, it } from 'vitest';
import { iconCatalog } from './catalog';

const table = (namespace: string) => ({ namespace, owner: 'o', icons: { a: { body: '<path/>', group: 'G', tags: [] } } });
const file = (namespace: string) => ({ file: `/${namespace}/icons.table.json`, table: table(namespace) });
const ctx = {};

describe('iconCatalog', () => {
  it('reads only the variants it was given, not what every object inherits', () => {
    const catalog = iconCatalog({});
    expect(() => catalog.add(ctx, file('constructor'))).not.toThrow();
    expect(catalog.variant(ctx, 'constructor', false)).toEqual([table('constructor')]);
    expect(() => catalog.variant(ctx, 'toString', false)).toThrow(/names no custom variant/);
  });
});

it('refuses a table whose namespace is a reserved variant name', () => {
  expect(() => iconCatalog({}).add({}, file('all'))).toThrow(/namespace "all".*reserved/);
});

it('names a ref with more than one colon as malformed, not as an unknown namespace', () => {
  const catalog = iconCatalog({});
  catalog.add(ctx, file('a'));
  catalog.record('m', { file: 'm.ts', gens: [], pkg: undefined, refs: ['a:b:c'] });
  expect(() => catalog.settle(ctx)).toThrow(/"a:b:c" is not an icon ref of the form namespace:name \(named in m\.ts\)/);
});
