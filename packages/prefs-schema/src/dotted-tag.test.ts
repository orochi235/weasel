import { expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import { prefJudge, prefReader } from './judge';

const encoding = { read: (value: unknown) => value === 'on', write: (value: boolean) => value ? 'on' : 'off' };

it('dotted tag', () => {
  const active = { kind: 'boolean', name: '', description: '', default: false, encoding };
  const item = {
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
