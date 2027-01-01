import { expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import { prefJudge, prefReader } from './judge';
import type { PrefBoolean, PrefLeaf, PrefObject } from './schema';
import type { PrefUnion } from './union';

const encoding = { read: (value: unknown) => value === 'on', write: (value: boolean) => value ? 'on' : 'off' };

it('dotted tag', () => {
  const active: PrefBoolean = { kind: 'boolean', name: '', description: '', default: false, encoding };
  const item: PrefUnion = {
    kind: 'union', name: '', description: '', tag: 'paint.type', default: { paint: { type: 'linear' } },
    variants: {
      linear: { kind: 'object', name: '', description: '', default: {}, children: { active } },
      solid: { kind: 'object', name: '', description: '', default: {}, children: { active: { ...active, encoding: undefined } } },
    },
  };
  const root: PrefGroup = { name: '', children: { brush: item } };
  const value = { paint: { type: 'linear' }, active: 'on' };
  const judge = prefJudge(root, prefReader(root, { brush: value }), { item, value });
  expect(judge({ path: 'brush.active', is: true }, 'showIf')).toBe(true);
  expect(judge({ path: 'active', from: 'item', is: true }, 'showIf')).toBe(true);
});

it('reads the enclosing union tag before normalizing its variant fields', () => {
  const base = { name: '', description: '' };
  const object = (children: Record<string, PrefLeaf>): PrefObject => ({ ...base, kind: 'object', default: {}, children });
  const paint: PrefUnion = {
    ...base, kind: 'union', tag: 'kind', default: { kind: 'solid', type: 'solid' },
    variants: { solid: object({}) },
  };
  const item: PrefUnion = {
    ...base, kind: 'union', tag: 'paint.type', default: undefined,
    variants: { linear: object({ paint }) },
  };
  const root: PrefGroup = { name: '', children: { brush: item, nested: object({ brush: item }) } };
  const value = { paint: { type: 'linear', kind: 'legacy' } };
  const judge = prefJudge(root, prefReader(root, { brush: value, nested: { brush: value } }), { item, value });
  expect(judge({ path: 'brush.paint.type', is: 'linear' }, 'showIf')).toBe(true);
  expect(judge({ path: 'nested.brush.paint.type', is: 'linear' }, 'showIf')).toBe(true);
  expect(judge({ path: 'paint.type', from: 'item', is: 'linear' }, 'showIf')).toBe(true);
});
