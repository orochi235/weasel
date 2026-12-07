import { describe, expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import type { PrefLeaf, PrefObject } from './schema';
import { applyPrefConditions, applyPrefEntryConditions, prefJudge, prefReader, prefStatusAt } from './status';
import type { PrefUnion } from './union';

const num = (name: string, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const variant = (children: PrefObject['children']): PrefObject => ({ kind: 'object', name: 'V', description: '', default: {}, children });
const locked = { path: 'lock', is: false } as const;
const fill: PrefUnion = {
  kind: 'union', name: 'Fill', description: '', default: { type: 'linear', angle: 0 }, tag: 'type',
  variants: {
    linear: variant({ angle: num('Angle', { enableIf: locked }) }),
    radial: variant({ angle: num('Angle'), radius: num('Radius', { enableIf: locked }) }),
  },
};
const lock = { kind: 'boolean', name: 'Lock', description: '', default: false } as PrefLeaf;
const schema: PrefGroup = { name: '', children: { lock, fill } };
const judge = (values: unknown) => prefJudge(schema, prefReader(schema, values));

describe('a field two variants of a union both hold', () => {
  it('takes its status from the variant the value holds', () => {
    const radial = { lock: true, fill: { type: 'radial', angle: 0 } };
    expect([...applyPrefConditions(schema, judge(radial)).disabled].sort()).toEqual(['fill.radius']);
    expect(prefStatusAt(schema, 'fill.angle', judge(radial)).enabled).toBe(true);
    const linear = { lock: true, fill: { type: 'linear', angle: 0 } };
    expect([...applyPrefConditions(schema, judge(linear)).disabled]).toEqual(['fill.angle']);
    expect(prefStatusAt(schema, 'fill.angle', judge(linear)).enabled).toBe(false);
    expect([...applyPrefConditions(schema, judge({ lock: true })).disabled]).toEqual(['fill.angle']);
  });

  it('answers for the union at a field only a variant the value does not hold has', () => {
    const radial = { lock: true, fill: { type: 'radial', angle: 0 } };
    const only: PrefUnion = { ...fill, variants: { linear: fill.variants.linear!, radial: variant({ radius: num('Radius') }) } };
    const lone: PrefGroup = { name: '', children: { lock, fill: only } };
    const holds = prefJudge(lone, prefReader(lone, radial));
    expect(applyPrefConditions(lone, holds).disabled.has('fill.angle')).toBe(false);
    expect(prefStatusAt(lone, 'fill.angle', holds).enabled).toBe(true);
  });

  it("applies a variant's own conditions to its fields", () => {
    const editing = { kind: 'boolean', name: 'Editing', description: '', default: false } as PrefLeaf;
    const gated: PrefUnion = {
      ...fill,
      variants: {
        linear: { ...variant({ angle: num('Angle') }), enableIf: { path: 'editing' } },
        radial: { ...variant({ radius: num('Radius') }), showIf: { path: 'editing' } },
      },
    };
    const own: PrefGroup = { name: '', children: { editing, fill: gated } };
    const at = (type: string) => prefJudge(own, prefReader(own, { editing: false, fill: { type } }));
    expect([...applyPrefConditions(own, at('linear')).disabled]).toEqual(['fill.angle']);
    expect(prefStatusAt(own, 'fill.angle', at('linear')).enabled).toBe(false);
    expect(applyPrefConditions(own, at('radial'), { keepHidden: true }).hidden.has('fill.radius')).toBe(true);
    expect(prefStatusAt(own, 'fill.radius', at('radial')).shown).toBe(false);
  });

  it('takes it from every variant where the judge names none', () => {
    const none = () => false;
    expect([...applyPrefConditions(schema, (c, f) => ('path' in c && c.path === 'fill.type' ? none() : judge({ lock: true })(c, f))).disabled].sort())
      .toEqual(['fill.angle', 'fill.radius']);
  });

  it('takes it from the variant an entry holds', () => {
    const item: PrefUnion = {
      ...fill,
      variants: {
        linear: variant({ angle: num('Angle', { enableIf: { from: 'item', path: 'spin', is: false } }) }),
        radial: variant({ angle: num('Angle') }),
      },
    };
    const entry = (value: unknown) => applyPrefEntryConditions(item, 'fills.0', prefJudge(schema, () => undefined, { item, value })).disabled;
    expect([...entry({ type: 'radial', angle: 0, spin: true })]).toEqual([]);
    expect([...entry({ type: 'linear', angle: 0, spin: true })]).toEqual(['fills.0.angle']);
  });
});

describe('a union in an entry that holds nothing', () => {
  it('answers for the variant the item holds unset, read by the entry’s path from the root', () => {
    const x = (extra: object) => ({ kind: 'number', name: 'X', description: '', default: 0, ...extra }) as PrefLeaf;
    const fill = {
      kind: 'union', name: 'Fill', description: '', tag: 'type', default: { type: 'b' },
      variants: { a: { name: 'A', children: { x: x({ enableIf: { path: 'never' } }) } }, b: { name: 'B', children: { x: x({}) } } },
    } as unknown as PrefLeaf;
    const schema: PrefGroup = { name: '', children: { fills: { kind: 'list', name: 'Fills', description: '', default: [], item: fill } as PrefLeaf } };
    const holds = prefJudge(schema, prefReader(schema, { fills: [null] }));
    expect(prefStatusAt(schema, 'fills.0.x', holds).enabled).toBe(true);
  });
});
