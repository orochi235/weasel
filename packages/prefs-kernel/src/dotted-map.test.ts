import { expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import { prefEntryStep, prefLeavesHolding, prefPathSteps } from './holding';
import { prefStatusAt } from './statusAt';
import { prefJudge, prefReader } from './judge';

const encoding = { read: (value: unknown) => value === 'on', write: (value: boolean) => value ? 'on' : 'off' };

it('dotted map', () => {
  const item = { kind: 'boolean', name: '', description: '', default: false, encoding, enableIf: { path: 'enabled', is: true } };
  const regions = { kind: 'map', name: '', description: '', default: {}, item };
  const locales = { ...regions, item: { kind: 'object', name: '', description: '', default: {}, children: { active: item } } };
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
  const item = { kind: 'object', name: '', description: '', default: {}, children: {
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
