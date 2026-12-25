import { expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import { prefLeavesHolding } from './holding';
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
