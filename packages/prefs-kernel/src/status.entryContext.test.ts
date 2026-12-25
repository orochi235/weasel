import { describe, expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import type { PrefLeaf, PrefObject } from './schema';
import { applyPrefConditions, applyPrefEntryConditions, prefJudge, prefReader } from './status';
import type { PrefUnion } from './union';

const flag = (name: string, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, ...extra }) as PrefLeaf;
const num = (name: string, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const variant = (children: PrefObject['children']): PrefObject => ({ kind: 'object', name: 'V', description: '', default: {}, children });
const list = (item: PrefLeaf): PrefLeaf => ({ kind: 'list', name: 'L', description: '', default: [], item }) as PrefLeaf;
const alias = (of: string): PrefLeaf => ({ kind: 'alias', name: '', description: '', default: undefined, of }) as PrefLeaf;

describe("an entry's pass inside a list nested in the variant it holds", () => {
  const section: PrefUnion = {
    kind: 'union', name: 'Section', description: '', default: { type: 'a' }, tag: 'type',
    variants: {
      a: variant({ rows: list(variant({ size: num('Size', { enableIf: { path: 'open' } }) }) as PrefLeaf) }),
      b: variant({ rows: list(variant({ size: num('Size') }) as PrefLeaf) }),
    },
  };
  const schema: PrefGroup = { name: '', children: { open: flag('Open'), sections: list(section as PrefLeaf) } };
  const root = { open: false };
  const read = prefReader(schema, root);

  it("asks the root conditions there, which the schema's pass could not answer for one variant", () => {
    expect(applyPrefConditions(schema, prefJudge(schema, read)).disabled.has('sections.*.rows.*.size')).toBe(false);
    const entry = (value: unknown) => applyPrefEntryConditions(section as PrefLeaf, 'sections.0', prefJudge(schema, read, { item: section as PrefLeaf, value }));
    expect(entry({ type: 'a', rows: [{}] }).disabled.has('sections.0.rows.*.size')).toBe(true);
    expect(entry({ type: 'b', rows: [{}] }).disabled.has('sections.0.rows.*.size')).toBe(false);
  });
});

describe("an alias in an entry's variant", () => {
  const actions: PrefGroup = {
    name: '',
    children: { doA: flag('A', { enableIf: { path: 'aOn' } }), doB: flag('B'), aOn: flag('A on') },
  };
  const item: PrefUnion = {
    kind: 'union', name: 'Tool', description: '', default: { type: 'a' }, tag: 'type',
    variants: { a: variant({ shortcut: alias('doA') }), b: variant({ shortcut: alias('doB') }) },
  };
  const values = { aOn: false };
  const holds = prefJudge(actions, prefReader(actions, values));
  const entry = (at: string, value: unknown, wrap: (item: PrefLeaf) => PrefLeaf = (x) => x) => {
    const leaf = wrap(item as PrefLeaf);
    return applyPrefEntryConditions(leaf, at, prefJudge(actions, prefReader(actions, values), { item: leaf, value }), { aliasOver: actions, aliasHolds: holds });
  };

  it('is narrowed by the leaf it shows in the variant the entry holds', () => {
    expect(entry('tools.0', { type: 'a' }).disabled.has('tools.0.shortcut')).toBe(true);
    expect(entry('tools.0', { type: 'b' }).disabled.has('tools.0.shortcut')).toBe(false);
  });

  it('is narrowed in a list nested in the variant', () => {
    const outer = (inner: PrefLeaf): PrefLeaf => variant({ tools: list(inner) }) as PrefLeaf;
    const wrapped = (value: unknown) => entry('groups.0', { tools: [value] }, outer);
    // Every entry of the inner list holds its own variant, so only a target every variant disables would be marked.
    expect(wrapped({ type: 'a' }).disabled.has('groups.0.tools.*.shortcut')).toBe(false);
    const onlyA: PrefUnion = { ...item, variants: { a: item.variants.a! } };
    const lone = applyPrefEntryConditions(outer(onlyA as PrefLeaf), 'groups.0', holds, { aliasOver: actions, aliasHolds: holds });
    expect(lone.disabled.has('groups.0.tools.*.shortcut')).toBe(true);
  });
});
