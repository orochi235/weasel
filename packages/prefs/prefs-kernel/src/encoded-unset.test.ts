import { expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import { prefJudge, prefReader } from './judge';
import type { PrefBoolean, PrefObject } from './schema';

const encoding = { read: (value: unknown) => value === 'on' || value === true, write: (value: boolean) => value ? 'on' : 'off' };

it('encoded unset', () => {
  const flag: PrefBoolean = { kind: 'boolean', name: '', description: '', default: true, scopes: [{ selector: 'mode' }], encoding };
  const root: PrefGroup = { name: '', children: {
    auto: { ...flag, auto: { on: true, value: 'on' } },
    emptyAuto: { ...flag, auto: { on: true } },
    scoped: { ...flag, defaultScope: { $by: 'mode', $in: { one: 'on' } } },
    emptyScope: { ...flag, defaultScope: { $by: 'mode', $in: { two: 'on' } } },
  } };
  const judge = prefJudge(root, prefReader(root, { mode: 'one' }));
  for (const path of ['auto', 'scoped']) expect(judge({ path, is: true }, 'showIf')).toBe(true);
  for (const path of ['emptyAuto', 'emptyScope']) expect(judge({ path, is: false }, 'showIf')).toBe(true);
});

it('interprets unset item encodings with any root reader', () => {
  const flag: PrefBoolean = {
    kind: 'boolean', name: '', description: '', default: true,
    encoding: { ...encoding, read: (value: unknown) => value === undefined || value === 'on' },
  };
  const row: PrefObject = { kind: 'object', name: '', description: '', default: {}, children: { on: flag } };
  const item: PrefObject = { ...row, children: { on: flag, rows: { kind: 'list', name: '', description: '', default: [], item: row } } };
  const schema: PrefGroup = { name: '', children: {} };
  for (const read of [() => undefined, prefReader(schema, {})]) {
    const judge = prefJudge(schema, read, { item, value: { rows: [{}] } });
    expect(judge({ from: 'item', path: 'on', is: true }, 'showIf')).toBe(true);
    expect(judge({ from: 'item', path: 'rows.0.on', is: true }, 'showIf')).toBe(true);
    expect(prefJudge(schema, read, { item: flag, value: undefined })({ from: 'item', path: '', is: true }, 'showIf')).toBe(true);
  }
});

it('distinguishes omitted and explicitly cleared scoped fields inside objects and entries', () => {
  const flag = {
    kind: 'enum', name: '', description: '', default: undefined, clearable: true,
    options: [{ value: 'on', label: 'On' }],
    scopes: [{ selector: 'mode' }], defaultScope: { $by: 'mode', $in: { one: 'on' } },
  } as const;
  const item = { kind: 'object', name: '', description: '', default: {}, children: { flag } } as const;
  const rows = { kind: 'list', name: '', description: '', default: [], item } as const;
  const schema: PrefGroup = { name: '', children: { row: item, rows } };
  const read = prefReader(schema, { mode: 'one', rows: [{}, { flag: null }] });
  expect(read('row.flag')).toBe('on');
  expect(read('rows.0.flag')).toBe('on');
  expect(read('rows.1.flag')).toBeUndefined();
  expect(prefReader(schema, { mode: 'one', row: { flag: undefined } })('row.flag')).toBeUndefined();
});
