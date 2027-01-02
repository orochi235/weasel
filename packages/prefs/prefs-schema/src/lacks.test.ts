import { describe, expect, it } from 'vitest';
import type { PrefGroup } from './index';
import { prefLeaves, prefSectionLeaves, visiblePrefSubtree } from './index';
import { prefLeavesHolding } from './internal';
import { prefJudge, prefReader } from './index';
import { prefLeafLacks } from './index';
import { PREF_KINDS, type PrefLeaf } from './index';
import { repairPrefValue } from './index';
import { applyPrefConditions, prefStatusAt } from './index';

const leaf = (kind: string, extra: object = {}): PrefLeaf => ({ kind, name: 'L', description: '', default: 'd', ...extra }) as unknown as PrefLeaf;

const LACKING: [lacks: string, leaf: PrefLeaf][] = [
  ['options', leaf('enum')],
  ['children', leaf('object')],
  ['tag', leaf('union', { variants: { a: leaf('object', { children: {} }) } })],
  ['variants', leaf('union', { tag: 'type' })],
  ['group', leaf('actions')],
  ['of', leaf('alias')],
  ['units', leaf('quantity')],
];

describe('a built-in leaf missing a field its kind needs', () => {
  it('is named the field, and any other leaf none', () => {
    for (const [lacks, bare] of LACKING) expect(prefLeafLacks(bare)).toBe(lacks);
    const bare = new Set<string>(LACKING.map(([, { kind }]) => kind));
    for (const kind of [...Object.keys(PREF_KINDS), 'toString', 'app-kind']) {
      if (!bare.has(kind)) expect(prefLeafLacks(leaf(kind))).toBeUndefined();
    }
  });

  it.each(LACKING)('describes no fields, and keeps its value as stored, with no %s', (_lacks, bare) => {
    const held = { type: 'a', x: 1 };
    const variant = leaf('union', { tag: 'type', variants: { a: bare } });
    const schema: PrefGroup = { name: '', children: { bare, list: leaf('list', { item: bare }), object: leaf('object', { children: { bare } }), variant } };
    expect([...prefLeaves(schema).keys()]).toEqual(['bare', 'list', 'object', 'variant']);
    expect(repairPrefValue(bare, held)).toBe(held);
    expect(repairPrefValue(variant, held)).toBe(held);
    const read = prefReader(schema, { bare: held, list: [held], object: { bare: held }, variant: held });
    const judge = prefJudge(schema, read);
    for (const path of ['bare', 'list.0', 'object.bare', 'variant']) {
      expect(prefLeavesHolding(schema, `${path}.x`)).not.toEqual([expect.objectContaining({ within: path })]);
      expect(prefStatusAt(schema, `${path}.x`, judge)).toEqual({ shown: true, enabled: true });
      expect(() => judge({ path: `${path}.x`, is: 1 }, 'showIf')).not.toThrow();
    }
    expect(visiblePrefSubtree(schema, false)?.children.bare).toBe(bare);
    expect(applyPrefConditions(schema, judge).shown?.children.bare).toBe(bare);
    expect(prefSectionLeaves(schema.children as Record<string, PrefLeaf>)).toHaveLength(4);
  });
});
