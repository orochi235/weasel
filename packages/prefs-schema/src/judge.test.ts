import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefSection } from './groups';
import type { PrefLeaf, PrefObject } from './schema';
import { prefLeavesHolding } from './holding';
import { prefJudge, prefReader } from './judge';
import { prefStatusAt } from './statusAt';

const num = (name: string, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 5, ...extra }) as PrefLeaf;

describe('prefReader', () => {
  it('reads a stored null as nothing held, as the control shows it', () => {
    const root: PrefGroup = { name: '', children: { n: num('N') } };
    const read = prefReader(root, { n: null });
    expect(read('n')).toBe(5);
    expect(prefJudge(root, read)({ path: 'n', atLeast: 1 }, 'showIf')).toBe(true);
  });

  it('reads a paint holding null as no paint', () => {
    const fill = { kind: 'paint', name: 'Fill', description: '', default: '#fff' } as unknown as PrefLeaf;
    expect(prefReader({ name: '', children: { fill } }, { fill: null })('fill')).toBeNull();
  });

  it('reads a stored list held to its length limits, as the store reads it', () => {
    const flag = { kind: 'boolean', name: 'F', description: '', default: false };
    const flags = (limits: object) =>
      ({ kind: 'list', name: 'Flags', description: '', default: [true, false], item: flag, ...limits }) as unknown as PrefLeaf;
    const capped = prefReader({ name: '', children: { flags: flags({ maxItems: 1 }) } }, { flags: [false, true] });
    expect(capped('flags.1')).toBeUndefined();
    expect(capped('flags')).toEqual([false]);
    const floored = prefReader({ name: '', children: { flags: flags({ minItems: 3 }) } }, { flags: [false] });
    expect(floored('flags.0')).toBe(true);
  });
});

const stroke = {
  kind: 'object', name: 'Stroke', description: '', default: { width: 1, dash: [4, 2] }, children: { width: num('Width') },
} as PrefObject;

describe('a field an object omits', () => {
  it('reads as absent where the object is held, and as the default’s field where it is not', () => {
    const root: PrefGroup = { name: '', children: { stroke } };
    expect(prefReader(root, { stroke: { width: 2 } })('stroke.dash')).toBeUndefined();
    expect(prefReader(root, {})('stroke.dash')).toEqual([4, 2]);
  });

  it('reads as the default of the leaf describing it, as a form draws it', () => {
    const root: PrefGroup = { name: '', children: { stroke } };
    expect(prefReader(root, { stroke: { dash: [1] } })('stroke.width')).toBe(5);
  });

  it('reads as absent in an entry that holds the object', () => {
    const holds = prefJudge({ name: '', children: {} }, () => undefined, { item: stroke, value: { width: 2 } });
    expect(holds({ from: 'item', path: 'dash' }, 'showIf')).toBe(false);
    expect(prefJudge({ name: '', children: {} }, () => undefined, { item: stroke, value: undefined })({ from: 'item', path: 'dash' }, 'showIf')).toBe(true);
  });
});

describe('prefJudge', () => {
  it('reads an entry holding null as its item’s default', () => {
    const item = num('Item');
    const holds = prefJudge({ name: '', children: {} }, () => undefined, { item, value: null });
    expect(holds({ from: 'item', path: '', is: 5 }, 'showIf')).toBe(true);
  });
});

describe('a split leaf whose selector is split by it', () => {
  it('reads the cycle as no selection rather than recursing', () => {
    const scoped = { $by: 'b', $in: {}, $else: 3 };
    const a = num('A', { scopes: [{ selector: 'b' }], defaultScope: scoped });
    const b = num('B', { scopes: [{ selector: 'a' }], defaultScope: { $by: 'a', $in: {}, $else: 4 } });
    const read = prefReader({ name: '', children: { a, b } }, {});
    expect(read('a')).toBe(3);
    expect(read('b')).toBe(4);
  });
});

describe('an entry of a list or a map read by its path from the root', () => {
  const row = {
    kind: 'object', name: 'Phase', description: '', default: {}, children: { hold: { kind: 'boolean', name: 'Hold', description: '', default: true } as PrefLeaf },
  } as PrefObject;
  const list = (item: PrefLeaf): PrefLeaf => ({ kind: 'list', name: 'Phases', description: '', default: [], item }) as PrefLeaf;
  const map = (item: PrefLeaf): PrefLeaf => ({ kind: 'map', name: 'M', description: '', default: {}, item }) as PrefLeaf;

  it('reads a field the entry omits as the item field’s default, as reading it from the entry does', () => {
    const root: PrefGroup = { name: '', children: { phases: list(row) } };
    expect(prefReader(root, { phases: [{}] })('phases.0.hold')).toBe(true);
    expect(prefJudge(root, () => undefined, { item: row, value: {} })({ from: 'item', path: 'hold' }, 'showIf')).toBe(true);
  });

  it('reads an entry holding null as the item holding nothing, as reading it from the entry does', () => {
    const root: PrefGroup = { name: '', children: { m: map(num('N')) } };
    expect(prefReader(root, { m: { k: null } })('m.k')).toBe(5);
    expect(prefJudge(root, () => undefined, { item: num('N'), value: null })({ from: 'item', path: '', is: 5 }, 'showIf')).toBe(true);
  });

  it('reads an entry holding nothing as the item’s auto value where it starts auto, from the root and from the entry', () => {
    const item = num('N', { auto: { on: true, value: 9 } } as Partial<PrefLeaf>);
    const root: PrefGroup = { name: '', children: { m: map(item) } };
    expect(prefReader(root, { m: { k: null } })('m.k')).toBe(9);
    expect(prefJudge(root, () => undefined, { item, value: undefined })({ from: 'item', path: '', is: 9 }, 'showIf')).toBe(true);
  });

  it('reads no entry where the list holds none', () => {
    const root: PrefGroup = { name: '', children: { phases: list(row) } };
    expect(prefReader(root, { phases: [] })('phases.0.hold')).toBeUndefined();
  });
});

describe('a field of a field an object omits', () => {
  const angle = num('Angle', { default: 0 });
  const nib = { kind: 'object', name: 'Nib', description: '', default: { angle: 45 }, children: { angle } } as PrefObject;
  const width = num('Width', { default: 0 });
  const fill = {
    kind: 'union', name: 'Fill', description: '', tag: 'type', default: { type: 'solid', width: 2 },
    variants: { solid: { kind: 'object', name: 'Solid', description: '', default: { width: 2 }, children: { width } } },
  } as unknown as PrefLeaf;
  const phases = { kind: 'list', name: 'Phases', description: '', default: [7], item: num('Phase') } as PrefLeaf;
  const style = { kind: 'object', name: 'Style', description: '', default: {}, children: { nib, fill, phases } } as PrefObject;
  const read = prefReader({ name: '', children: { style } }, { style: {} });

  it('reads through the default of the field holding it, as the form draws it', () => {
    expect(read('style.nib')).toEqual({ angle: 45 });
    expect(read('style.nib.angle')).toBe(45);
  });

  it('reads a union field’s variant from the union’s default', () => {
    expect(read('style.fill.width')).toBe(2);
    expect(read('style.fill.type')).toBe('solid');
  });

  it('reads a list field’s entries from the list’s default', () => {
    expect(read('style.phases.0')).toBe(7);
  });
});

describe('a path two declared leaves lie on', () => {
  const border = { kind: 'object', name: 'Border', description: '', default: {}, children: { width: num('Width', { default: 2 }) } } as PrefObject;
  const style = { kind: 'app-style', name: 'Style', description: '', default: undefined } as unknown as PrefLeaf;

  it('is read as the more specific leaf describes it, whichever is listed first', () => {
    for (const members of [{ style, 'style.border': border }, { 'style.border': border, style }]) {
      const section: PrefSection = { name: '', members };
      expect(prefReader(section, {})('style.border.width')).toBe(2);
      expect(prefLeavesHolding(section, 'style.border.width')).toEqual([{ leaf: border.children.width, within: 'style.border' }]);
    }
  });

  it('takes its status from the more specific leaf, whichever is listed first', () => {
    const hidden = { ...border, showIf: { path: 'off' } } as PrefObject;
    for (const members of [{ style, 'style.border': hidden }, { 'style.border': hidden, style }]) {
      expect(prefStatusAt({ name: '', members }, 'style.border.width', prefJudge({ name: '', members }, () => undefined)).shown).toBe(false);
    }
  });
});

describe('a row holding no value over a setting at its key', () => {
  it('leaves the setting to answer', () => {
    const over: PrefGroup = { name: '', children: { enabled: { kind: 'boolean', name: 'On', description: '', default: true } as PrefLeaf } };
    const label = { kind: 'label', name: 'Enabled', description: '', default: undefined } as unknown as PrefLeaf;
    const own: PrefSection = { name: '', members: { enabled: label } };
    const read = prefReader(own, {}, over);
    expect(read('enabled')).toBe(true);
    expect(prefJudge(own, read, undefined, over)({ path: 'enabled', is: true }, 'showIf')).toBe(true);
  });
});

describe('a clearable leaf holding nothing', () => {
  const limit = num('Limit', { clearable: true } as Partial<PrefLeaf>);

  it('reads as cleared, as its field shows, not as its default', () => {
    const box = { kind: 'object', name: 'Box', description: '', default: {}, children: { limit } } as PrefObject;
    const rows = { kind: 'list', name: 'Rows', description: '', default: [], item: limit } as unknown as PrefLeaf;
    const root: PrefGroup = { name: '', children: { limit, box, rows } };
    const read = prefReader(root, { box: {}, rows: [null] });
    expect(read('limit')).toBeUndefined();
    expect(read('box.limit')).toBeUndefined();
    expect(read('rows.0')).toBeUndefined();
    expect(prefJudge(root, read)({ path: 'limit' }, 'showIf')).toBe(false);
    expect(prefJudge(root, () => undefined, { item: limit, value: undefined })({ from: 'item', path: '' }, 'showIf')).toBe(false);
  });
});

describe('an object leaf holding a scalar it cannot lift', () => {
  it('reads its fields as absent, as the form shows them blank', () => {
    const line = { kind: 'object', name: 'Line', description: '', default: { width: 2 }, children: { width: num('Width', { default: undefined }) } } as PrefObject;
    const root: PrefGroup = { name: '', children: { line } };
    expect(prefReader(root, { line: 'medium' })('line.width')).toBeUndefined();
    expect(prefReader(root, { line: { width: 3 } })('line.width')).toBe(3);
  });
});

describe('a scoped field of an object or an entry', () => {
  const mode = { kind: 'enum', name: 'Mode', description: '', default: 'advanced', options: ['basic', 'advanced'] } as unknown as PrefLeaf;
  const gap = num('Gap', { default: 1, scopes: [{ selector: 'mode' }], defaultScope: { $by: 'mode', $in: { advanced: 4 } } } as Partial<PrefLeaf>);

  it('reads the option its selector names, as a leaf of the root does', () => {
    const box = { kind: 'object', name: 'Box', description: '', default: {}, children: { gap } } as PrefObject;
    const gaps = { kind: 'list', name: 'Gaps', description: '', default: [], item: gap } as unknown as PrefLeaf;
    const root: PrefGroup = { name: '', children: { mode, box, gaps, gap } };
    const read = prefReader(root, { box: {}, gaps: [null] });
    expect(read('gap')).toBe(4);
    expect(read('box.gap')).toBe(4);
    expect(read('gaps.0')).toBe(4);
    expect(prefJudge(root, read, { item: gap, value: undefined })({ from: 'item', path: '', is: 4 }, 'showIf')).toBe(true);
  });
});

describe('a union holding a tag no variant has', () => {
  it('reads as the union’s default, its tag and its fields', () => {
    const fill = {
      kind: 'union', name: 'Fill', description: '', tag: 'type', default: { type: 'solid', width: 2 },
      variants: { solid: { kind: 'object', name: 'Solid', description: '', default: { width: 2 }, children: { width: num('Width') } } },
    } as unknown as PrefLeaf;
    const box = { kind: 'object', name: 'Box', description: '', default: {}, children: { fill } } as PrefObject;
    const read = prefReader({ name: '', children: { fill, box } }, { fill: { type: 'legacy' }, box: { fill: { type: 'legacy' } } });
    expect(read('fill.type')).toBe('solid');
    expect(read('fill.width')).toBe(2);
    expect(read('box.fill.width')).toBe(2);
  });
});

describe('a split value stored for a leaf that no longer declares its selector', () => {
  it('reads the option the stored selector names, as the store does', () => {
    const mode = { kind: 'enum', name: 'Mode', description: '', default: 'b', options: ['a', 'b'] } as unknown as PrefLeaf;
    const read = prefReader({ name: '', children: { mode, gap: num('Gap') } }, { gap: { $by: 'mode', $in: { b: 9 }, $else: 1 } });
    expect(read('gap')).toBe(9);
  });
});

describe('a value shaped like a split one on a leaf that holds objects and declares no scopes', () => {
  it('reads as the value it is', () => {
    const tags = { kind: 'map', name: 'Tags', description: '', default: {}, item: num('Tag') } as unknown as PrefLeaf;
    const held = { $by: 'mode', $in: { a: 1 } };
    const root: PrefGroup = { name: '', children: { tags } };
    const read = prefReader(root, { tags: held });
    expect(read('tags')).toEqual(held);
    expect(prefJudge(root, read)({ path: 'tags' }, 'showIf')).toBe(true);
  });
});

describe('a split value the schema beneath holds', () => {
  it('reads the option its selector names as the schema over it reads that selector', () => {
    const mode = (def: string) => ({ kind: 'enum', name: 'Mode', description: '', default: def, options: ['a', 'b'] }) as unknown as PrefLeaf;
    const gap = num('Gap', { scopes: [{ selector: 'mode' }], defaultScope: { $by: 'mode', $in: { a: 1, b: 4 } } } as Partial<PrefLeaf>);
    const over: PrefGroup = { name: '', children: { mode: mode('a'), gap } };
    const own: PrefGroup = { name: '', children: { mode: mode('b') } };
    const read = prefReader(own, {}, over);
    expect(read('mode')).toBe('b');
    expect(read('gap')).toBe(4);
  });
});

describe('a field the schema beneath holds, under a leaf the panel redeclares', () => {
  const judge = (own: PrefGroup, over: PrefGroup) => prefJudge(own, prefReader(own, {}, over), undefined, over);

  it('is decoded under the variant of the value it came from', () => {
    const on = { kind: 'boolean', name: 'On', description: '', default: false, encoding: { read: (s: unknown) => s === 'on', write: (v: boolean) => (v ? 'on' : 'off') } } as unknown as PrefLeaf;
    const fill = {
      kind: 'union', name: 'Fill', description: '', tag: 'type', default: { type: 'linear', switch: 'on' },
      variants: {
        linear: { kind: 'object', name: 'Linear', description: '', default: {}, children: { switch: on } },
        radial: { kind: 'object', name: 'Radial', description: '', default: {}, children: {} },
      },
    } as unknown as PrefLeaf;
    const front = { kind: 'object', name: 'Fill', description: '', default: { type: 'radial' }, children: {} } as PrefObject;
    expect(judge({ name: '', children: { fill: front } }, { name: '', children: { fill } })({ path: 'fill.switch', is: true }, 'showIf')).toBe(true);
  });

  it('is decoded against its siblings in the value it came from', () => {
    const dash = {
      kind: 'boolean', name: 'Dash', description: '', default: false,
      encoding: { read: (s: unknown, sib?: Record<string, unknown>) => Array.isArray(s) && s[0] === sib?.width, write: () => [] },
    } as unknown as PrefLeaf;
    const base = { kind: 'object', name: 'Stroke', description: '', default: { width: 2, dash: [2] }, children: { width: num('Width'), dash } } as PrefObject;
    const front = { kind: 'object', name: 'Stroke', description: '', default: { width: 4 }, children: { width: num('Width') } } as PrefObject;
    expect(judge({ name: '', children: { stroke: front } }, { name: '', children: { stroke: base } })({ path: 'stroke.dash', is: true }, 'showIf')).toBe(true);
  });
});

describe('a field of an object leaf holding a scalar it lifts', () => {
  it('is decoded against the siblings the scalar lifts to', () => {
    const bold = {
      kind: 'boolean', name: 'Bold', description: '', default: false,
      encoding: { read: (s: unknown, sib?: Record<string, unknown>) => s === 'yes' && sib?.inherited === true, write: () => 'no' },
    } as unknown as PrefLeaf;
    const style = {
      kind: 'object', name: 'Style', description: '', default: {}, children: { bold },
      fromScalar: (v: unknown) => ({ bold: v, inherited: true }),
    } as unknown as PrefObject;
    const root: PrefGroup = { name: '', children: { style } };
    expect(prefJudge(root, prefReader(root, { style: 'yes' }))({ path: 'style.bold', is: true }, 'showIf')).toBe(true);
  });
});

describe('an entry a list does not hold', () => {
  it('is not decoded, so a decoder reading absence as on does not make it hold', () => {
    const toggle = {
      kind: 'boolean', name: 'On', description: '', default: false,
      encoding: { read: (s: unknown) => s !== 'off', write: (v: boolean) => (v ? 'on' : 'off') },
    } as unknown as PrefLeaf;
    const items = { kind: 'list', name: 'Items', description: '', default: [], item: toggle } as unknown as PrefLeaf;
    const root: PrefGroup = { name: '', children: { items } };
    const holds = (values: unknown) => prefJudge(root, prefReader(root, values))({ path: 'items.0', is: true }, 'showIf');
    expect(holds({ items: [] })).toBe(false);
    expect(holds({ items: ['on'] })).toBe(true);
  });
});

describe('an encoded leaf holding nothing', () => {
  const grid = {
    kind: 'boolean', name: 'Grid', description: '', default: true,
    encoding: { read: (stored: unknown) => stored === undefined || stored === 'on', write: (on: boolean) => (on ? 'on' : 'off') },
  } as unknown as PrefLeaf;
  const root: PrefGroup = { name: '', children: { grid } };

  it('reads as on to a condition, as its encoding reads nothing stored', () => {
    expect(prefJudge(root, prefReader(root, {}))({ path: 'grid', is: true }, 'showIf')).toBe(true);
    expect(prefJudge(root, prefReader(root, { grid: 'off' }))({ path: 'grid', is: true }, 'showIf')).toBe(false);
  });

  it('reads the same through a schema drawn over', () => {
    const own: PrefGroup = { name: '', children: { angle: num('Angle') } };
    expect(prefJudge(own, prefReader(own, {}, root), undefined, root)({ path: 'grid', is: true }, 'showIf')).toBe(true);
  });
});
