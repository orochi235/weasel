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
  catalog.record('m', { file: 'm.ts', gens: [], refs: ['a:b:c'] });
  expect(() => catalog.settle(ctx)).toThrow(/"a:b:c" is not an icon ref of the form namespace:name \(named in m\.ts\)/);
});

describe('a file whose regenerated table names another namespace', () => {
  const at = (file: string, namespace: string, owner = 'o') => ({ file, table: { ...table(namespace), owner } });

  it('leaves its old namespace, which another package can then take', () => {
    const catalog = iconCatalog({});
    catalog.add(ctx, at('/t.json', 'old'));
    expect(catalog.add(ctx, at('/t.json', 'new'))).toBe(true);
    expect(() => catalog.variant(ctx, 'old', true)).toThrow(/names no custom variant/);
    expect(catalog.variant(ctx, 'all', true).map((t) => t.namespace)).toEqual(['new']);
    expect(() => catalog.add(ctx, at('/u.json', 'old', 'other'))).not.toThrow();
  });

  it('leaves what other files hold of it, and stays where it was when the new name is refused', () => {
    const catalog = iconCatalog({});
    catalog.add(ctx, at('/t.json', 'old'));
    catalog.add(ctx, at('/copy.json', 'old'));
    catalog.add(ctx, at('/u.json', 'taken', 'other'));
    expect(() => catalog.add(ctx, at('/t.json', 'taken'))).toThrow(/claimed by both other and o/);
    expect(() => catalog.add(ctx, at('/t.json', 'all'))).toThrow(/reserved/);
    const namespaces = () => catalog.variant(ctx, 'all', true).map((t) => t.namespace).sort();
    expect(namespaces()).toEqual(['old', 'taken']);
    catalog.add(ctx, at('/t.json', 'new'));
    expect(namespaces()).toEqual(['new', 'old', 'taken']);
  });
});
