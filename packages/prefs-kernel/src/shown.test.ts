import { describe, expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import { prefValueAt } from './helpers';
import { prefJudge, prefReader } from './judge';
import type { PrefLeaf, PrefObject } from './schema';
import type { PrefUnion } from './union';

const toggle = (read: (stored: unknown, siblings: Record<string, unknown> | undefined) => boolean): PrefLeaf =>
  ({ kind: 'boolean', name: '', description: '', default: false, encoding: { read, write: (on: boolean) => on } }) as PrefLeaf;
const width: PrefLeaf = { kind: 'number', name: '', description: '', default: 0 };
const object = (children: PrefObject['children'], fromScalar?: PrefObject['fromScalar']): PrefObject =>
  ({ kind: 'object', name: '', description: '', default: {}, children, ...(fromScalar ? { fromScalar } : {}) });
const isOn = (schema: PrefGroup, values: unknown, path: string): boolean =>
  prefJudge(schema, prefReader(schema, values))({ path, is: true }, 'showIf');

describe('a condition on an encoded field of a map entry', () => {
  const on = toggle((stored) => stored === 'on');
  const cards = { kind: 'map', name: '', description: '', default: {}, item: object({ enabled: on, 'details.enabled': on }) } as PrefLeaf;
  const schema: PrefGroup = { name: '', children: { cards } };
  const holds = (held: unknown): boolean => isOn(schema, { cards: held }, 'cards.card.details.enabled');

  it('decodes it under whichever key the map holds, the longest where it holds both', () => {
    expect(holds({ card: { details: { enabled: 'on' } } })).toBe(true);
    expect(holds({ 'card.details': { enabled: 'on' } })).toBe(true);
    expect(holds({ card: { details: { enabled: 'on' } }, 'card.details': { enabled: 'off' } })).toBe(false);
    expect(holds({ card: { details: { enabled: 'off' } }, 'card.details': { enabled: 'on' } })).toBe(true);
  });

  it('hands it the siblings of the entry it is in', () => {
    const wide = toggle((stored, siblings) => stored === siblings?.width);
    const item = object({ on: wide, width, details: object({ on: wide, width }) });
    const maps: PrefGroup = { name: '', children: { cards: { ...cards, item } as PrefLeaf } };
    const own = { on: 4, width: 4 };
    const other = { on: 4, width: 5 };
    expect(isOn(maps, { cards: { card: { ...other, details: own } } }, 'cards.card.details.on')).toBe(true);
    expect(isOn(maps, { cards: { card: { details: other }, 'card.details': own } }, 'cards.card.details.on')).toBe(true);
    expect(isOn(maps, { cards: { 'card.details': own } }, 'cards.card.details.on')).toBe(true);
  });
});

describe('the siblings a condition decodes a field with', () => {
  const matches = toggle((stored, siblings) => stored === siblings?.width);

  it('are lifted by the variant held, not the first one declared', () => {
    const body = (by: number): PrefObject =>
      object({ body: object({ on: matches, width }, (n) => ({ on: (n as number) * 2, width: (n as number) * by })) });
    const shape: PrefUnion = { kind: 'union', name: '', description: '', tag: 'type', default: undefined, variants: { p: body(3), q: body(2) } };
    const schema: PrefGroup = { name: '', children: { shape } };
    expect(isOn(schema, { shape: { type: 'q', body: 5 } }, 'shape.body.on')).toBe(true);
    expect(isOn(schema, { shape: { type: 'p', body: 5 } }, 'shape.body.on')).toBe(false);
  });

  it('are lifted from a tuple the object is stored as', () => {
    const stroke = object({ on: matches, width }, (t) => ({ on: (t as number[])[0], width: (t as number[])[1] }));
    const schema: PrefGroup = { name: '', children: { stroke } };
    expect(isOn(schema, { stroke: [4, 4] }, 'stroke.on')).toBe(true);
    expect(isOn(schema, { stroke: [4, 5] }, 'stroke.on')).toBe(false);
  });
});

it('decodes only against the held entry even when its variant lacks the field', () => {
  const flag = toggle((stored) => stored === undefined);
  const item: PrefUnion = {
    kind: 'union', name: '', description: '', default: undefined, tag: 'type',
    variants: { long: object({ flag }), short: object({ 'details.flag': flag }), blank: object({}) },
  };
  const cards = { kind: 'map', name: '', description: '', default: {}, item } as const;
  const root: PrefGroup = { name: '', children: { cards, nested: { ...cards, item: object({ cards }) } } };
  const values = { card: { type: 'short' }, 'card.details': { type: 'blank' } };
  expect(isOn(root, { cards: values }, 'cards.card.details.flag')).toBe(false);
  expect(isOn(root, { nested: { key: { cards: values } } }, 'nested.key.cards.card.details.flag')).toBe(false);
});

it('compares strings at the same length their controls display', () => {
  const name = { kind: 'string', name: '', description: '', default: '', maxLength: 4 } as const;
  const rows = { kind: 'list', name: '', description: '', default: [], item: object({ name }) } as const;
  const root: PrefGroup = { name: '', children: { name, group: object({ name }), rows } };
  const values = { name: 'Draft', group: { name: 'Draft' }, rows: [{ name: 'abc😀' }] };
  const judge = prefJudge(root, prefReader(root, values));
  expect(judge({ path: 'name', is: 'Draf' }, 'showIf')).toBe(true);
  expect(judge({ path: 'group.name', is: 'Draf' }, 'showIf')).toBe(true);
  expect(judge({ path: 'rows.0.name', is: 'abc' }, 'showIf')).toBe(true);
  expect(prefJudge(root, (path) => path === 'name' ? values.name : undefined)({ path: 'name', is: 'Draf' }, 'showIf')).toBe(true);
});

it('does not decode a field under an object that cannot be lifted', () => {
  const body = object({ flag: toggle((stored) => stored === undefined) });
  const nested = object({ body });
  const shape: PrefUnion = {
    kind: 'union', name: '', description: '', tag: 'type', default: undefined, variants: { solid: object({ body }) },
  };
  const rows = { kind: 'list', name: '', description: '', default: [], item: nested } as const;
  const schema: PrefGroup = { name: '', children: { body, nested, shape, rows } };
  const values = { body: 1, nested: 1, shape: { type: 'solid', body: 1 }, rows: [1] };
  for (const read of [prefReader(schema, values), (path: string) => prefValueAt(values, path)]) {
    const judge = prefJudge(schema, read);
    for (const path of ['body.flag', 'nested.body.flag', 'shape.body.flag', 'rows.0.body.flag']) {
      expect(judge({ path, is: null }, 'showIf')).toBe(true);
    }
  }
  expect(isOn(schema, { body: {} }, 'body.flag')).toBe(true);
  expect(isOn(schema, {}, 'body.flag')).toBe(true);
});
