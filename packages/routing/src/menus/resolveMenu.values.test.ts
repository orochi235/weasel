import { describe, expect, it, vi } from 'vitest';
import type { MenuColorEntry, MenuEntry, MenuNumberEntry, MenuTextEntry } from '@weasel-js/menu';
import { pref, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs-schema';
import { decimal, METRIC_MM, percent } from '@weasel-js/quantity';
import { resolveSchemaMenu, type MenuSources } from './resolveMenu';

function valued(initial: Record<string, unknown>, withChange = true): MenuSources & { onChange: ReturnType<typeof vi.fn> } {
  const store = { ...initial };
  const onChange = vi.fn((path: string, value: unknown) => { store[path] = value; });
  return {
    actions: () => [], depsFor: () => undefined, trigger: () => true,
    values: (p) => store[p], ...(withChange ? { onChange } : {}),
  } as MenuSources & { onChange: ReturnType<typeof vi.fn> };
}

const menu = (children: Record<string, PrefLeaf | PrefGroup>): PrefGroup => ({ name: '', children });
const only = (es: MenuEntry[]) => { expect(es).toHaveLength(1); return es[0]!; };

describe('resolveSchemaMenu: number leaves', () => {
  it('draws a number as a row holding its value, bounds, and step, that writes it', () => {
    const src = valued({ zoom: 8 });
    const e = only(resolveSchemaMenu(menu({ zoom: pref.number('Magnification', 4, { min: 2, max: 16, step: 1, access: 'm' }) }), src));
    expect(e).toMatchObject({ kind: 'number', key: 'zoom', label: 'Magnification', value: 8, min: 2, max: 16, step: 1, access: 'm' });
    (e as MenuNumberEntry).set(12);
    expect(src.onChange).toHaveBeenCalledWith('zoom', 12);
  });

  it('bounds a number by the minAt and maxAt it reads from the values beside it', () => {
    const src = valued({ w: 30, floor: 25, ceiling: 40 });
    const leaf = pref.number('Width', 0, { min: 0, max: 100, minAt: (read) => read('floor') as number, maxAt: (read) => read('ceiling') as number });
    const e = only(resolveSchemaMenu(menu({ w: leaf }), src)) as MenuNumberEntry;
    expect(e).toMatchObject({ min: 25, max: 40 });
  });

  it('shows and takes a value in its display unit, and stores it in its own', () => {
    const src = valued({ angle: Math.PI / 2 });
    const leaf = pref.number('Angle', 0, { min: 0, max: Math.PI, step: Math.PI / 180, unit: { suffix: '°', scale: Math.PI / 180 } });
    const e = only(resolveSchemaMenu(menu({ angle: leaf }), src)) as MenuNumberEntry;
    expect(e.value).toBeCloseTo(90);
    expect(e.max).toBeCloseTo(180);
    expect(e.step).toBeCloseTo(1);
    expect(e.suffix).toBe('°');
    e.set(45);
    expect(src.onChange.mock.calls[0]![1]).toBeCloseTo(Math.PI / 4);
  });

  it('has no value where none is stored, and is disabled as a readout or when its condition fails', () => {
    const src = valued({ on: false });
    const es = resolveSchemaMenu(menu({
      on: pref.boolean('On', false),
      a: pref.number('A', 1),
      b: pref.number('B', 1, { readout: true }),
      c: pref.number('C', 1, { enableIf: { path: 'on' } }),
    }), src);
    expect(es.slice(1)).toMatchObject([
      { kind: 'number', value: undefined }, { kind: 'number', disabled: true }, { kind: 'number', disabled: true },
    ]);
    expect(es[1]).not.toHaveProperty('disabled', true);
  });

  it('writes nothing when a readout is set', () => {
    const src = valued({ b: 1 });
    (only(resolveSchemaMenu(menu({ b: pref.number('B', 1, { readout: true }) }), src)) as MenuNumberEntry).set(5);
    expect(src.onChange).not.toHaveBeenCalled();
  });

  it('carries the display its leaf shows the value in', () => {
    const display = percent();
    const e = only(resolveSchemaMenu(menu({ a: pref.number('A', 0.5, { display }) }), valued({ a: 0.5 })));
    expect(e).toMatchObject({ kind: 'number', display });
  });

  it("shows a value at its unit's places, trailing zeros included, where the leaf names no display", () => {
    const leaf = pref.number('Length', 1, { unit: { suffix: 'in', scale: 1, places: 2 } });
    const e = only(resolveSchemaMenu(menu({ l: leaf }), valued({ l: 1.5 })));
    expect(e).toMatchObject({ kind: 'number', display: decimal({ places: 2, grouping: false }) });
  });

  it('carries its endless ends and word for infinity, and holds an infinity stored at one', () => {
    const leaf = pref.number('Cap', 10, { min: 0, max: 100, endless: 'max', infinity: 'uncapped' });
    const e = only(resolveSchemaMenu(menu({ cap: leaf }), valued({ cap: Infinity }))) as MenuNumberEntry;
    expect(e).toMatchObject({ value: Infinity, endless: 'max', infinity: 'uncapped' });
    expect(only(resolveSchemaMenu(menu({ cap: pref.number('Cap', 10, { max: 100 }) }), valued({ cap: Infinity }))))
      .toMatchObject({ value: undefined });
  });

  it('carries the units its field reads typed, its own suffix among them', () => {
    const leaf = pref.number('Width', 10, { unit: { suffix: 'cm', scale: 10, accepts: { mm: 0.1 } } });
    const e = only(resolveSchemaMenu(menu({ w: leaf }), valued({ w: 10 }))) as MenuNumberEntry;
    expect(e.accepts).toEqual({ cm: 1, mm: 0.1 });
  });

  it('is left out without onChange, as a boolean is', () => {
    expect(resolveSchemaMenu(menu({ a: pref.number('A', 1) }), valued({ a: 1 }, false))).toEqual([]);
  });
});

describe('resolveSchemaMenu: quantity leaves', () => {
  it('changes unit from the base where neither the value nor the default is in a unit the leaf has', () => {
    const src = valued({});
    const es = resolveSchemaMenu(menu({ margin: pref.quantity('Margin', { value: 1, unit: 'lb' }, METRIC_MM, { min: 20 }) }), src);
    const units = es[1] as Extract<MenuEntry, { kind: 'submenu' }>;
    const cm = units.entries.find((e) => e.key.endsWith('/cm')) as Extract<MenuEntry, { kind: 'item' }>;
    cm.run();
    expect(src.onChange).toHaveBeenCalledWith('margin', { value: 2, unit: 'cm' });
  });
});

describe('resolveSchemaMenu: color and string leaves', () => {
  it('draws a color as a row that writes it, offering opacity when the leaf has alpha', () => {
    const src = valued({ fill: '#336699' });
    const e = only(resolveSchemaMenu(menu({ fill: pref.color('Fill', '#000000', { alpha: true }) }), src));
    expect(e).toMatchObject({ kind: 'color', key: 'fill', label: 'Fill', value: '#336699', alpha: true });
    (e as MenuColorEntry).set!('#ff000080');
    expect(src.onChange).toHaveBeenCalledWith('fill', '#ff000080');
  });

  it('draws a color read-only when it is a readout', () => {
    const e = only(resolveSchemaMenu(menu({ fill: pref.color('Fill', '', { readout: true }) }), valued({ fill: '#336699' })));
    expect(e).toMatchObject({ kind: 'color', value: '#336699' });
    expect(e).not.toHaveProperty('set');
  });

  it('draws a color as a row showing it, readout or not, when nothing writes it', () => {
    const es = resolveSchemaMenu(menu({
      picked: pref.color('Color', '', { readout: true }),
      fill: pref.color('Fill', '#000000'),
    }), valued({ picked: '#336699' }, false));
    expect(es).toEqual([
      { kind: 'color', key: 'picked', label: 'Color', value: '#336699' },
      { kind: 'color', key: 'fill', label: 'Fill', value: undefined },
    ]);
  });

  it('draws a string as a text row holding its value, that writes it', () => {
    const src = valued({ name: 'Layer 1' });
    const e = only(resolveSchemaMenu(menu({ name: pref.string('Name', '', { access: 'n' }) }), src));
    expect(e).toMatchObject({ kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', access: 'n' });
    expect(e).not.toHaveProperty('disabled');
    (e as MenuTextEntry).set('Layer 2');
    expect(src.onChange).toHaveBeenCalledWith('name', 'Layer 2');
  });

  it('draws a string read-only, as its name and value, when it is a readout or nothing writes it', () => {
    const readOnly = only(resolveSchemaMenu(menu({ name: pref.string('Name', '') }), valued({ name: 'Layer 1' }, false)));
    expect(readOnly).toMatchObject({ kind: 'item', label: 'Name: Layer 1', disabled: true });
    const readout = only(resolveSchemaMenu(menu({ name: pref.string('Name', '', { readout: true }) }), valued({ name: 'Layer 1' })));
    expect(readout).toMatchObject({ kind: 'item', label: 'Name: Layer 1', disabled: true });
  });

  it('disables a text row whose enableIf fails', () => {
    const schema = menu({ name: pref.string('Name', '', { enableIf: { path: 'on' } }) });
    const e = resolveSchemaMenu(schema, valued({ name: 'x', on: false })).find((x) => x.kind === 'text');
    expect(e).toMatchObject({ kind: 'text', disabled: true });
  });

  it("leaves live the leaf its group's enableIf reads, so the group can be switched back on", () => {
    const schema = menu({
      glow: { name: 'Glow', enableIf: { path: 'glow.on' }, children: { on: pref.boolean('Glow', false), size: pref.number('Size', 1) } },
    });
    const es = resolveSchemaMenu(schema, valued({ 'glow.on': false, 'glow.size': 1 }));
    const glow = es.find((x) => x.key === 'glow.on');
    expect(glow).toBeDefined();
    expect(glow).not.toHaveProperty('disabled', true);
    expect(es.find((x) => x.key === 'glow.size')).toMatchObject({ disabled: true });
  });
});

describe('resolveSchemaMenu: a compound leaf with nothing reading values', () => {
  it('is left out, as a color or string is', () => {
    const src: MenuSources = { actions: () => [], depsFor: () => undefined, trigger: () => true };
    const leaves: Record<string, PrefLeaf> = {
      fill: { kind: 'paint', name: 'Fill', description: '', default: null } as never,
      obj: { kind: 'object', name: 'Obj', description: '', default: {}, children: { a: pref.number('A', 1) } } as never,
      list: { kind: 'list', name: 'List', description: '', default: [], item: pref.number('N', 1) } as never,
      union: { kind: 'union', name: 'U', description: '', default: null, tag: 'type', variants: { a: { name: 'A', children: {} } } } as never,
    };
    for (const [k, leaf] of Object.entries(leaves)) expect(resolveSchemaMenu(menu({ [k]: leaf }), src)).toEqual([]);
  });
});

it('resolveSchemaMenu draws a leaf that lacks a field its kind needs as a disabled row', () => {
  const src: MenuSources = { actions: () => [], depsFor: () => undefined, trigger: () => true, values: () => undefined };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  for (const kind of ['enum', 'object', 'union', 'actions']) {
    const leaf = { kind, name: 'Bare', description: '', default: null } as unknown as PrefLeaf;
    expect(resolveSchemaMenu(menu({ bare: leaf }), src)).toEqual([expect.objectContaining({ kind: 'item', label: 'Bare', disabled: true })]);
  }
  expect(warn).toHaveBeenCalledTimes(4);
  warn.mockRestore();
});

describe('resolveSchemaMenu: a clearable leaf', () => {
  it('gives a number row that writes no value, unless it is not clearable or a readout', () => {
    const src = valued({ a: 1, b: 1, c: 1 });
    const [a, b, c] = resolveSchemaMenu(menu({
      a: { ...pref.number('A', 0), clearable: true } as unknown as PrefLeaf, b: pref.number('B', 0), c: { ...pref.number('C', 0), clearable: true, readout: true } as unknown as PrefLeaf,
    }), src) as MenuNumberEntry[];
    expect([b!.clear, c!.clear]).toEqual([undefined, undefined]);
    a!.clear!();
    expect(src.onChange).toHaveBeenCalledExactlyOnceWith('a', undefined);
  });

  it('is cleared by choosing the option an enum holds', () => {
    const src = valued({ script: 'super' });
    const script = { ...pref.enum('Script', 'super', ['super', 'sub']), clearable: true, default: undefined } as unknown as PrefLeaf;
    const [first, second] = resolveSchemaMenu(menu({ script }), src) as { run(): void }[];
    first!.run();
    expect(src.onChange).toHaveBeenLastCalledWith('script', undefined);
    second!.run();
    expect(src.onChange).toHaveBeenLastCalledWith('script', 'sub');
  });
});

it("resolveSchemaMenu cuts a string to its leaf's maxLength, shown and set", () => {
  const src = valued({ a: 'abcd' });
  const leaf = { ...pref.string('A', ''), maxLength: 3 };
  const row = only(resolveSchemaMenu(menu({ a: leaf }), src)) as MenuTextEntry;
  expect(row).toMatchObject({ value: 'abc', maxLength: 3 });
  row.set('ab😀');
  expect(src.onChange).toHaveBeenLastCalledWith('a', 'ab');
  expect(only(resolveSchemaMenu(menu({ a: { ...leaf, readout: true } }), valued({ a: 'abcd' })))).toMatchObject({ label: 'A: abc' });
});
