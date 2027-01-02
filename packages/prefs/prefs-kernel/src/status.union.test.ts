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

describe('a union as the item of a list, with a field only one variant conditions on the root', () => {
  const go = (extra: Partial<PrefLeaf> = {}) => ({ kind: 'action', name: 'Go', description: '', default: undefined, ...extra }) as PrefLeaf;
  const item: PrefUnion = {
    ...fill,
    variants: {
      linear: variant({ angle: num('Angle', { enableIf: locked }), go: go({ activeIf: { path: 'lock' } }) }),
      radial: variant({ angle: num('Angle'), go: go() }),
    },
  };
  const fills = { kind: 'list', name: 'Fills', description: '', default: [], item } as PrefLeaf;
  const listed: PrefGroup = { name: '', children: { lock, fills } };
  const root = { lock: true };
  const holds = prefJudge(listed, prefReader(listed, root));
  const entry = (value: unknown) => applyPrefEntryConditions(item, 'fills.0', prefJudge(listed, prefReader(listed, root), { item, value }));

  it('leaves the field unmarked in the schema pass, which cannot tell the variants apart', () => {
    const applied = applyPrefConditions(listed, holds);
    expect(applied.disabled.has('fills.*.angle')).toBe(false);
    expect(applied.active.has('fills.*.go')).toBe(false);
  });

  it("marks it in the entry's pass for the variant the entry holds", () => {
    const linear = entry({ type: 'linear', angle: 0 });
    expect([...linear.disabled]).toEqual(['fills.0.angle']);
    expect([...linear.active]).toEqual(['fills.0.go']);
    const radial = entry({ type: 'radial', angle: 0 });
    expect([...radial.disabled]).toEqual([]);
    expect([...radial.active]).toEqual([]);
  });

  it('still marks a field every variant marks in the schema pass', () => {
    const both: PrefUnion = { ...item, variants: { linear: variant({ angle: num('Angle', { enableIf: locked }) }), radial: variant({ angle: num('Angle', { enableIf: locked }) }) } };
    const schema: PrefGroup = { name: '', children: { lock, fills: { ...fills, item: both } as PrefLeaf } };
    expect(applyPrefConditions(schema, prefJudge(schema, prefReader(schema, root))).disabled.has('fills.*.angle')).toBe(true);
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

describe('a field several held variants have, asked of the walk and of one path', () => {
  const reversed = (union: PrefUnion): PrefUnion => ({ ...union, variants: Object.fromEntries(Object.entries(union.variants).reverse()) });

  it('agrees inside an entry whose tag cannot be read, whichever variant comes first', () => {
    for (const item of [fill, reversed(fill)]) {
      const listed: PrefGroup = { name: '', children: { lock, fills: { kind: 'list', name: 'Fills', description: '', default: [], item } as PrefLeaf } };
      const holds = prefJudge(listed, prefReader(listed, { lock: true }));
      expect(applyPrefConditions(listed, holds).disabled.has('fills.*.angle')).toBe(false);
      expect(prefStatusAt(listed, 'fills.*.angle', holds).enabled).toBe(true);
    }
  });

  it('marks where any marks it for a judge that names no variant, whichever variant comes first', () => {
    for (const union of [fill, reversed(fill)]) {
      const each: PrefGroup = { name: '', children: { lock, fill: union } };
      const base = prefJudge(each, prefReader(each, { lock: true }));
      const holds: typeof base = (c, f) => ('path' in c && c.path === 'fill.type' ? false : base(c, f));
      expect(applyPrefConditions(each, holds).disabled.has('fill.angle')).toBe(true);
      expect(prefStatusAt(each, 'fill.angle', holds).enabled).toBe(false);
    }
  });
});

describe('a field one held variant hides and another disables', () => {
  const lockedWidth = num('Width', { enableIf: locked });
  const item: PrefUnion = {
    ...fill,
    variants: {
      linear: variant({ width: num('Width', { showIf: { path: 'plain', is: false } }) }),
      radial: variant({ width: lockedWidth }),
    },
  };
  const plain = { kind: 'boolean', name: 'Plain', description: '', default: false } as PrefLeaf;
  const listed: PrefGroup = { name: '', children: { lock, plain, rows: { kind: 'list', name: 'Rows', description: '', default: [], item } as PrefLeaf } };
  const holds = prefJudge(listed, prefReader(listed, { lock: true, plain: true }));

  it('is unmarked inside an unread entry, the hidden variant having it too, with or without keepHidden', () => {
    expect(applyPrefConditions(listed, holds).disabled.has('rows.*.width')).toBe(false);
    expect(applyPrefConditions(listed, holds, { keepHidden: true }).disabled.has('rows.*.width')).toBe(false);
    expect(prefStatusAt(listed, 'rows.*.width', holds).enabled).toBe(true);
  });

  it('counts the fields of a hidden object as had', () => {
    const boxed: PrefUnion = {
      ...fill,
      variants: {
        linear: variant({ box: { kind: 'object', name: 'Box', description: '', default: {}, showIf: { path: 'plain', is: false }, children: { width: num('Width') } } as PrefLeaf }),
        radial: variant({ box: { kind: 'object', name: 'Box', description: '', default: {}, children: { width: lockedWidth } } as PrefLeaf }),
      },
    };
    const schema: PrefGroup = { ...listed, children: { ...listed.children, rows: { kind: 'list', name: 'Rows', description: '', default: [], item: boxed } as PrefLeaf } };
    const judge = prefJudge(schema, prefReader(schema, { lock: true, plain: true }));
    expect(applyPrefConditions(schema, judge).disabled.has('rows.*.box.width')).toBe(false);
    expect(prefStatusAt(schema, 'rows.*.box.width', judge).enabled).toBe(true);
  });
});

describe("a union's tag", () => {
  const solid = { kind: 'object', name: 'Solid', description: '', default: {}, children: { width: num('Width') } } as PrefObject;
  const none = { kind: 'object', name: 'None', description: '', default: {}, children: {} } as PrefObject;
  const strokeOf = (tag: string): PrefUnion => ({
    kind: 'union', name: 'Stroke', description: '', default: {}, tag, enableIf: { path: `stroke.${tag}`, is: 'solid' }, variants: { solid, none },
  });

  for (const tag of ['kind', 'paint.kind']) {
    it(`stays live, as ${tag}, where the union is enabled by it`, () => {
      const schema: PrefGroup = { name: '', children: { stroke: strokeOf(tag) } };
      const value = tag === 'kind' ? { kind: 'none' } : { paint: { kind: 'none' } };
      const holds = prefJudge(schema, prefReader(schema, { stroke: value }));
      expect(prefStatusAt(schema, `stroke.${tag}`, holds).enabled).toBe(true);
      expect(prefStatusAt(schema, 'stroke', holds).enabled).toBe(false);
      const { disabled } = applyPrefConditions(schema, holds);
      expect(disabled.has('stroke')).toBe(true);
      expect(disabled.has(`stroke.${tag}`)).toBe(false);
    });
  }

  it('is disabled with a union disabled from above', () => {
    const stroke: PrefUnion = { ...strokeOf('kind'), enableIf: locked };
    const schema: PrefGroup = { name: '', children: { lock, stroke } };
    const holds = prefJudge(schema, prefReader(schema, { lock: true, stroke: { kind: 'solid' } }));
    expect([...applyPrefConditions(schema, holds).disabled].sort()).toEqual(['stroke', 'stroke.kind', 'stroke.width']);
    expect(prefStatusAt(schema, 'stroke.kind', holds).enabled).toBe(false);
  });
});
