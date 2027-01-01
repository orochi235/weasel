import { expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import type { PrefMap } from './map';
import type { PrefBoolean, PrefLeaf, PrefObject } from './schema';
import { prefEntryStep, prefLeavesHolding, prefPathSteps } from './holding';
import { prefStatusAt } from './statusAt';
import { prefJudge, prefReader } from './judge';

const encoding = { read: (value: unknown) => value === 'on', write: (value: boolean) => value ? 'on' : 'off' };

it('dotted map', () => {
  const item: PrefLeaf = { kind: 'boolean', name: '', description: '', default: false, encoding, enableIf: { path: 'enabled', is: true } };
  const regions: PrefMap = { kind: 'map', name: '', description: '', default: {}, item };
  const locales: PrefMap = { ...regions, item: { kind: 'object', name: '', description: '', default: {}, children: { active: item } } };
  const root: PrefGroup = { name: '', children: { regions, locales } };
  const read = prefReader(root, { regions: { 'en.US': 'on' }, locales: { 'en.US': { active: 'on' } } });
  for (const path of ['regions.en.US', String.raw`locales.en\.US.active`]) {
    expect(prefLeavesHolding(root, path)).toEqual([expect.objectContaining({ leaf: item })]);
    expect(prefStatusAt(root, path, prefJudge(root, read)).enabled).toBe(false);
    expect(read(path)).toBe('on');
    expect(prefJudge(root, read)({ path, is: true }, 'showIf')).toBe(true);
  }
});

it('round-trips dots and backslashes in map keys', () => {
  const item: PrefObject = { kind: 'object', name: '', description: '', default: {}, children: {
    active: { kind: 'boolean', name: '', description: '', default: false },
  } };
  const root: PrefGroup = { name: '', children: { regions: { kind: 'map', name: '', description: '', default: {}, item } } };
  const parts = ['', '.', '\\', 'directory'];
  for (const key of parts.flatMap((a) => parts.flatMap((b) => parts.map((c) => a + b + c)))) {
    const step = prefEntryStep(key);
    const path = 'regions.' + step + '.active';
    expect(prefPathSteps(path)).toEqual(['regions', step, 'active']);
    expect(prefReader(root, { regions: { [key]: { active: true } } })(path)).toBe(true);
  }
});

it('tries intermediate held keys and uses the same entry for status', () => {
  const flag: PrefBoolean = { kind: 'boolean', name: '', description: '', default: false };
  const item: PrefObject = { kind: 'object', name: '', description: '', default: {}, children: {
    on: { ...flag, enableIf: { path: 'editing' } },
    'c.on': flag,
  } };
  const root: PrefGroup = { name: '', children: { editing: flag, regions: { kind: 'map', name: '', description: '', default: {}, item } } };
  const read = prefReader(root, { regions: { 'a.b': { c: { on: true } } } });
  expect(read('regions.a.b.c.on')).toBe(true);
  expect(prefStatusAt(root, 'regions.a.b.c.on', prefJudge(root, read)).enabled).toBe(true);
});

it('reads escaped keys in an itemless map and ordinary properties of a list', () => {
  const base = { name: '', description: '' };
  const item: PrefObject = { ...base, kind: 'object', default: {}, children: {} };
  const root: PrefGroup = { name: '', children: {
    regions: { ...base, kind: 'map', default: {} } as unknown as PrefLeaf,
    rows: { ...base, kind: 'list', default: [], item },
  } };
  const read = prefReader(root, { regions: { 'office.east': true }, rows: [{}, {}] });
  expect(read(String.raw`regions.office\.east`)).toBe(true);
  expect(read('rows.length')).toBe(2);
});
