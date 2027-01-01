import { describe, expect, it, vi } from 'vitest';
import type { MenuColorEntry, MenuEntry, MenuItemEntry, MenuNumberEntry, MenuTextEntry, MenuSubmenuEntry } from '@weasel-js/menu';
import {
  pref, type PrefField, type PrefGroup, type PrefLeaf, type PrefList, type PrefMap, type PrefObject, type PrefPaint,
  type PrefUnion, type PrefValueBase,
} from '@weasel-js/prefs-schema';
import { resolveSchemaMenu, type MenuSources } from './resolveMenu';
import { parentPath, pathSegment, pathSegments } from './paths';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { 'angle-dial': PrefValueBase<'angle-dial', number> }
}

/** Values held whole at each top-level key, as a prefs store holds them, read at a dotted path. */
function store(initial: Record<string, unknown>, extra: Partial<MenuSources> = {}) {
  const held: Record<string, unknown> = { ...initial };
  const onChange = vi.fn((path: string, value: unknown) => { held[path] = value; });
  const values = (path: string) => {
    let cur: unknown = held;
    for (const seg of path.split('.')) cur = cur !== null && typeof cur === 'object' ? (cur as Record<string, unknown>)[seg] : undefined;
    return cur;
  };
  const src: MenuSources = { actions: () => [], depsFor: () => undefined, trigger: () => true, values, onChange, ...extra };
  return { src, held, onChange };
}

const menu = (children: Record<string, PrefLeaf | PrefGroup>): PrefGroup => ({ name: '', children });
const only = (es: MenuEntry[]) => { expect(es).toHaveLength(1); return es[0]!; };
const sub = (e: MenuEntry) => { expect(e.kind).toBe('submenu'); return e as MenuSubmenuEntry; };
const rowsOf = (e: MenuEntry) => sub(e).entries.filter((x) => x.kind !== 'separator');
const leafOf = <L extends PrefLeaf>(l: Omit<L, 'description'>): L => ({ description: '', ...l }) as unknown as L;

const stroke = leafOf<PrefObject>({
  kind: 'object', name: 'Stroke', default: { width: 1, color: '#000000' },
  children: { width: pref.number('Width', 1), color: pref.color('Color', '#000000') },
});

describe('resolveSchemaMenu: an object leaf', () => {
  it('is a submenu of its fields, which read inside the value and write the object whole', () => {
    const { src, onChange } = store({ stroke: { width: 3, color: '#ff0000' } });
    const e = only(resolveSchemaMenu(menu({ stroke }), src));
    expect(e).toMatchObject({ kind: 'submenu', key: 'stroke', label: 'Stroke' });
    const [width, color] = rowsOf(e) as [MenuNumberEntry, MenuColorEntry];
    expect(width).toMatchObject({ kind: 'number', key: 'stroke.width', value: 3 });
    expect(color).toMatchObject({ kind: 'color', key: 'stroke.color', value: '#ff0000' });
    width.set(5);
    expect(onChange).toHaveBeenLastCalledWith('stroke', { width: 5, color: '#ff0000' });
  });

  it('starts a write from its default when nothing is held', () => {
    const { src, onChange } = store({});
    const [width] = rowsOf(only(resolveSchemaMenu(menu({ stroke }), src))) as [MenuNumberEntry];
    expect(width.value).toBe(1);
    width.set(2);
    expect(onChange).toHaveBeenLastCalledWith('stroke', { width: 2, color: '#000000' });
  });

  it('draws a section among its fields without adding to their paths', () => {
    const boxed = leafOf<PrefObject>({
      kind: 'object', name: 'Box', default: {},
      children: { size: pref.section('Size', { w: pref.number('W', 0) }) },
    });
    const { src, onChange } = store({ box: { w: 4 } });
    const [w] = rowsOf(only(resolveSchemaMenu(menu({ box: boxed }), src))) as [MenuNumberEntry];
    expect(w).toMatchObject({ key: 'box.w', value: 4 });
    w.set(6);
    expect(onChange).toHaveBeenLastCalledWith('box', { w: 6 });
  });

  it('disables its fields when it is a readout', () => {
    const { src } = store({ stroke: { width: 3 } });
    const [width] = rowsOf(only(resolveSchemaMenu(menu({ stroke: { ...stroke, readout: true } }), src)));
    expect(width).toMatchObject({ disabled: true });
  });
});

describe('resolveSchemaMenu: a list leaf', () => {
  const caps = leafOf<PrefList>({ kind: 'list', name: 'Caps', default: [], item: pref.number('Cap', 0), maxItems: 3 });

  it('is a submenu of its entries named for their place, each writing the list whole', () => {
    const { src, onChange } = store({ caps: [10, 20] });
    const rows = rowsOf(only(resolveSchemaMenu(menu({ caps }), src)));
    expect(rows.map((r) => (r as { label: string }).label)).toEqual(['Cap 1', 'Cap 2', 'Add Cap', 'Remove Cap']);
    (rows[1] as MenuNumberEntry).set(25);
    expect(onChange).toHaveBeenLastCalledWith('caps', [10, 25]);
  });

  it('removes any entry from a submenu naming each', () => {
    const { src, onChange } = store({ caps: [10, 20, 30] });
    const remove = sub(rowsOf(only(resolveSchemaMenu(menu({ caps }), src))).find((r) => r.key === 'caps/-')!);
    expect(remove.entries.map((r) => (r as MenuItemEntry).label)).toEqual(['Cap 1', 'Cap 2', 'Cap 3']);
    (remove.entries[1] as MenuItemEntry).run();
    expect(onChange).toHaveBeenLastCalledWith('caps', [10, 30]);
  });

  it('adds an entry at its item default and removes one, within its bounds', () => {
    const { src, onChange } = store({ caps: [10, 20] });
    const rows = rowsOf(only(resolveSchemaMenu(menu({ caps: { ...caps, minItems: 2 } }), src)));
    const add = rows.find((r) => r.key === 'caps/+') as MenuItemEntry;
    const remove = sub(rows.find((r) => r.key === 'caps/-')!);
    expect(remove.disabled).toBe(true);
    expect(remove.entries.every((r) => (r as MenuItemEntry).disabled)).toBe(true);
    add.run();
    expect(onChange).toHaveBeenLastCalledWith('caps', [10, 20, 0]);
    const full = rowsOf(only(resolveSchemaMenu(menu({ caps }), store({ caps: [1, 2, 3] }).src)));
    expect(full.find((r) => r.key === 'caps/+')).toMatchObject({ disabled: true });
  });

  it('draws an entry that is an object as a submenu that writes into its entry', () => {
    const strokes = leafOf<PrefList>({ kind: 'list', name: 'Strokes', default: [], item: stroke });
    const { src, onChange } = store({ strokes: [{ width: 1, color: '#000000' }, { width: 2, color: '#111111' }] });
    const second = sub(rowsOf(only(resolveSchemaMenu(menu({ strokes }), src)))[1]!);
    expect(second.label).toBe('Stroke 2');
    (second.entries[0] as MenuNumberEntry).set(9);
    expect(onChange).toHaveBeenLastCalledWith('strokes', [{ width: 1, color: '#000000' }, { width: 9, color: '#111111' }]);
  });
});

describe('resolveSchemaMenu: an enum entry', () => {
  const quality = pref.enum('Quality', 'low', ['low', 'high']);
  const named = (e: MenuEntry) => rowsOf(e).slice(0, 2).map((r) => [r.kind, r.label, rowsOf(r).map((o) => o.key)]);

  it('is a submenu of its options named for its place or its key', () => {
    const { src, onChange } = store({ list: ['low', 'high'], map: { Desktop: 'low', Mobile: 'high' } });
    const list = leafOf<PrefList>({ kind: 'list', name: 'Qualities', default: [], item: quality });
    const map = leafOf<PrefMap>({ kind: 'map', name: 'Devices', default: {}, item: quality });
    const [ofList, ofMap] = resolveSchemaMenu(menu({ list, map }), src);
    expect(named(ofList!)).toEqual([
      ['submenu', 'Quality 1', ['list.0/low', 'list.0/high']], ['submenu', 'Quality 2', ['list.1/low', 'list.1/high']],
    ]);
    expect(named(ofMap!)).toEqual([
      ['submenu', 'Desktop', ['map.Desktop/low', 'map.Desktop/high']], ['submenu', 'Mobile', ['map.Mobile/low', 'map.Mobile/high']],
    ]);
    (rowsOf(rowsOf(ofList!)[0]!)[1] as MenuItemEntry).run();
    expect(onChange).toHaveBeenLastCalledWith('list', ['high', 'high']);
  });

  it('is one too where the item is an alias of an enum', () => {
    const list = leafOf<PrefList>({ kind: 'list', name: 'Qualities', default: [], item: leafOf<PrefLeaf>({ kind: 'alias', name: 'Q', of: 'quality' } as never) });
    const e = resolveSchemaMenu(menu({ quality, list }), store({ quality: 'low', list: [0] }).src).at(-1)!;
    expect(rowsOf(e)[0]).toMatchObject({ kind: 'submenu', label: 'Q 1' });
  });
});

describe('resolveSchemaMenu: a map leaf', () => {
  it('opens on its Add row, with no separator before it, while empty', () => {
    const { src } = store({ sizes: {} });
    const empty = leafOf<PrefMap>({ kind: 'map', name: 'Sizes', default: {}, item: pref.number('Size', 0) });
    expect(sub(only(resolveSchemaMenu(menu({ sizes: empty }), src))).entries.map((e) => e.key)).toEqual(['sizes/+']);
  });

  const sizes = leafOf<PrefMap>({ kind: 'map', name: 'Sizes', default: {}, item: pref.number('Size', 0) });

  it('is a submenu of its entries named for their keys, a key holding a dot among them', () => {
    const { src, onChange } = store({ sizes: { small: 8, large: 24, 'a.b': 1, 'c\\d': 2 } });
    const rows = rowsOf(only(resolveSchemaMenu(menu({ sizes }), src))).filter((r) => r.kind === 'number') as MenuNumberEntry[];
    expect(rows.map((r) => [r.label, r.value])).toEqual([['small', 8], ['large', 24], ['a.b', 1], ['c\\d', 2]]);
    rows[1]!.set(30);
    expect(onChange).toHaveBeenLastCalledWith('sizes', { small: 8, large: 30, 'a.b': 1, 'c\\d': 2 });
    rows[2]!.set(5);
    expect(onChange).toHaveBeenLastCalledWith('sizes', { small: 8, large: 30, 'a.b': 5, 'c\\d': 2 });
    rows[3]!.set(6);
    expect(onChange).toHaveBeenLastCalledWith('sizes', { small: 8, large: 30, 'a.b': 5, 'c\\d': 6 });
  });

  it('writes into an entry under a dotted key inside an object', () => {
    const box = leafOf<PrefObject>({ kind: 'object', name: 'Box', default: {}, children: { sizes } });
    const { src, onChange } = store({ box: { sizes: { 'x.y': 1 } } });
    const inner = sub(rowsOf(only(resolveSchemaMenu(menu({ box }), src)))[0]!);
    (inner.entries[0] as MenuNumberEntry).set(4);
    expect(onChange).toHaveBeenLastCalledWith('box', { sizes: { 'x.y': 4 } });
  });

  it('adds an entry under the key typed into its add row, at its item default', () => {
    const { src, onChange } = store({ sizes: { small: 8 } });
    const add = rowsOf(only(resolveSchemaMenu(menu({ sizes }), src))).find((r) => r.key === 'sizes/+') as MenuTextEntry;
    expect(add).toMatchObject({ kind: 'text', label: 'Add Size', value: undefined });
    add.set('');
    add.set('small');
    expect(onChange).not.toHaveBeenCalled();
    add.set('huge.ish');
    expect(onChange).toHaveBeenLastCalledWith('sizes', { small: 8, 'huge.ish': 0 });
  });

  it('removes any entry from a submenu naming each key', () => {
    const { src, onChange } = store({ sizes: { small: 8, 'a.b': 1 } });
    const remove = sub(rowsOf(only(resolveSchemaMenu(menu({ sizes }), src))).find((r) => r.key === 'sizes/-')!);
    expect(remove.entries.map((r) => (r as MenuItemEntry).label)).toEqual(['small', 'a.b']);
    (remove.entries[1] as MenuItemEntry).run();
    expect(onChange).toHaveBeenLastCalledWith('sizes', { small: 8 });
  });

  it('offers no add or remove when it is a readout', () => {
    const { src } = store({ sizes: { small: 8 } });
    const rows = rowsOf(only(resolveSchemaMenu(menu({ sizes: { ...sizes, readout: true } }), src)));
    expect(rows.map((r) => r.key)).toEqual(['sizes.small']);
  });
});

describe('resolveSchemaMenu: a map of encoded booleans', () => {
  it('hands an entry under a dotted key the map as its siblings', () => {
    const read = vi.fn((stored: unknown) => stored === 'on');
    const flags = leafOf<PrefMap>({
      kind: 'map', name: 'Flags', default: {},
      item: { ...pref.boolean('Flag', false), encoding: { read, write: (on: boolean) => (on ? 'on' : 'off') } } as PrefLeaf,
    });
    const { src } = store({ flags: { 'a.b': 'on' } });
    resolveSchemaMenu(menu({ flags }), src);
    expect(read).toHaveBeenCalledWith('on', { 'a.b': 'on' });
  });
});

describe('parentPath', () => {
  it('splits at the last unescaped dot', () => {
    expect(parentPath('m.a\\.b')).toBe('m');
    expect(parentPath('m.a\\\\.b')).toBe('m.a\\\\');
    expect(parentPath('m')).toBeUndefined();
  });
});

describe('pathSegment', () => {
  it('escapes a dot and a backslash, and pathSegments reads them back', () => {
    const keys = ['a.b', 'c\\d', 'plain', '', 'x\\.y'];
    expect(pathSegments(keys.map(pathSegment).join('.'))).toEqual(keys);
  });
});

describe('resolveSchemaMenu: a union leaf', () => {
  const gradient = leafOf<PrefUnion>({
    kind: 'union', name: 'Gradient', tag: 'type', default: { type: 'linear', angle: 90 },
    variants: {
      linear: leafOf<PrefObject>({ kind: 'object', name: 'Linear', default: { angle: 0 }, children: { angle: pref.number('Angle', 0) } }),
      radial: leafOf<PrefObject>({ kind: 'object', name: 'Radial', default: { radius: 1 }, children: { radius: pref.number('Radius', 1) } }),
    },
  });

  it('is a submenu of its variants, checked for the one held, then that variant’s fields', () => {
    const { src, onChange } = store({ g: { type: 'radial', radius: 4 } });
    const rows = rowsOf(only(resolveSchemaMenu(menu({ g: gradient }), src)));
    expect(rows.map((r) => [(r as { label: string }).label, (r as { checked?: boolean }).checked, (r as { radio?: true }).radio])).toEqual([
      ['Linear', false, true], ['Radial', true, true], ['Radius', undefined, undefined],
    ]);
    (rows[2] as MenuNumberEntry).set(6);
    expect(onChange).toHaveBeenLastCalledWith('g', { type: 'radial', radius: 6 });
    (rows[0] as MenuItemEntry).run();
    expect(onChange).toHaveBeenLastCalledWith('g', { angle: 0, type: 'linear' });
  });
});

describe('resolveSchemaMenu: a field leaf', () => {
  it('is a submenu offering the value-holding leaves of its kinds, checked for the one named', () => {
    const target = leafOf<PrefField>({ kind: 'field', name: 'Follows', default: '', kinds: ['number'] });
    const { src, onChange } = store({ target: 'b' });
    const schema = menu({ a: pref.number('A', 0), b: pref.number('B', 0), c: pref.string('C', ''), target });
    const e = resolveSchemaMenu(schema, src).find((x) => x.key === 'target')!;
    const rows = rowsOf(e) as MenuItemEntry[];
    expect(rows.map((r) => [r.label, r.checked, r.radio])).toEqual([['A', false, true], ['B', true, true]]);
    rows[0]!.run();
    expect(onChange).toHaveBeenLastCalledWith('target', 'a');
  });

  it('offers the leaves of a section given as the schema to read over', () => {
    const target = leafOf<PrefField>({ kind: 'field', name: 'Follows', default: '', kinds: ['number'] });
    const over = pref.section('Fields', { 'a.b': pref.number('A', 0), c: pref.string('C', '') });
    const [e] = resolveSchemaMenu(menu({ target }), store({}, { over }).src);
    expect(rowsOf(e!).map((r) => r.key)).toEqual(['target/a.b']);
  });
});

describe('resolveSchemaMenu: a paint leaf', () => {
  const fill = leafOf<PrefPaint>({ kind: 'paint', name: 'Fill', default: null, alpha: true });

  it('is a color row while solid, writing a solid paint that keeps its other fields', () => {
    const { src, onChange } = store({ fill: { color: '#336699', opacity: 0.5 } });
    const e = only(resolveSchemaMenu(menu({ fill }), src)) as MenuColorEntry;
    expect(e).toMatchObject({ kind: 'color', value: '#336699', alpha: true });
    e.set!('#ff0000');
    expect(onChange).toHaveBeenLastCalledWith('fill', { color: '#ff0000', opacity: 0.5 });
  });

  it('is a color row holding none for no paint, and reads as its kind otherwise', () => {
    expect(only(resolveSchemaMenu(menu({ fill }), store({ fill: null }).src))).toMatchObject({ kind: 'color', value: undefined });
    const other = only(resolveSchemaMenu(menu({ fill }), store({ fill: { kind: 'linear', stops: [] } }).src));
    expect(other).toMatchObject({ kind: 'item', label: 'Fill: linear', disabled: true });
  });
});

describe('resolveSchemaMenu: an app-defined leaf', () => {
  const custom = { kind: 'angle-dial', name: 'Dial', description: '', default: 0 } as PrefLeaf;

  it('is left out without customRows', () => {
    expect(resolveSchemaMenu(menu({ dial: custom }), store({ dial: 3 }).src)).toEqual([]);
  });

  it('is drawn by customRows, which reads and writes where the leaf sits', () => {
    const customRows = vi.fn((_leaf: PrefLeaf, at: { key: string; values(p: string): unknown; onChange?(p: string, v: unknown): void }) => [
      { kind: 'item' as const, key: at.key, label: `Dial ${String(at.values('box.dial'))}`, run: () => at.onChange?.('box.dial', 7) },
    ]);
    const box = leafOf<PrefObject>({ kind: 'object', name: 'Box', default: {}, children: { dial: custom } });
    const { src, onChange } = store({ box: { dial: 3 } }, { customRows });
    const row = rowsOf(only(resolveSchemaMenu(menu({ box }), src)))[0] as MenuItemEntry;
    expect(row).toMatchObject({ key: 'box.dial', label: 'Dial 3' });
    row.run();
    expect(onChange).toHaveBeenLastCalledWith('box', { dial: 7 });
  });
});

describe('resolveSchemaMenu: reading a compound leaf', () => {
  it('hands a field of an unstored object the defaulted object as its siblings', () => {
    const read = vi.fn((stored: unknown) => stored === 'on');
    const box = leafOf<PrefObject>({
      kind: 'object', name: 'Box', default: { on: 'off', size: 2 },
      children: { on: { ...pref.boolean('On', false), encoding: { read, write: (v: boolean) => (v ? 'on' : 'off') } } as PrefLeaf },
    });
    resolveSchemaMenu(menu({ box }), store({}).src);
    expect(read).toHaveBeenCalledWith('off', { on: 'off', size: 2 });
  });

  it('reads a list past its bounds as its schema does: cut to maxItems, or its default under minItems', () => {
    const caps = leafOf<PrefList>({ kind: 'list', name: 'Caps', default: [7, 8], item: pref.number('Cap', 0), minItems: 2, maxItems: 3 });
    const long = rowsOf(only(resolveSchemaMenu(menu({ caps }), store({ caps: [1, 2, 3, 4, 5] }).src)));
    expect(long.filter((r) => r.kind === 'number').map((r) => (r as MenuNumberEntry).value)).toEqual([1, 2, 3]);
    const short = rowsOf(only(resolveSchemaMenu(menu({ caps }), store({ caps: [1] }).src)));
    expect(short.filter((r) => r.kind === 'number').map((r) => (r as MenuNumberEntry).value)).toEqual([7, 8]);
  });

  it('leaves a union as it is when the variant it holds is chosen again', () => {
    const shape = leafOf<PrefUnion>({
      kind: 'union', name: 'Shape', tag: 'kind', default: { kind: 'a', size: 1 },
      variants: { a: leafOf<PrefObject>({ kind: 'object', name: 'A', default: { size: 1 }, children: { size: pref.number('Size', 1) } }) },
    });
    const { src, onChange } = store({ s: { kind: 'a', size: 7 } });
    (rowsOf(only(resolveSchemaMenu(menu({ s: shape }), src)))[0] as MenuItemEntry).run();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('writes a paint color over the paint held when it is set, not when the menu was drawn', () => {
    const fill = leafOf<PrefPaint>({ kind: 'paint', name: 'Fill', default: null });
    const { src, held, onChange } = store({ fill: { color: '#336699', opacity: 0.5 } });
    const e = only(resolveSchemaMenu(menu({ fill }), src)) as MenuColorEntry;
    held.fill = { color: '#336699', opacity: 0.2 };
    e.set!('#ff0000');
    expect(onChange).toHaveBeenLastCalledWith('fill', { color: '#ff0000', opacity: 0.2 });
  });
});

describe('resolveSchemaMenu: a list edited after its menu drew', () => {
  const caps = leafOf<PrefList>({ kind: 'list', name: 'Caps', default: [], item: pref.number('Cap', 0), minItems: 1, maxItems: 2 });

  it('adds and removes only within its bounds as the list stands when the row runs', () => {
    const { src, held, onChange } = store({ caps: [1] });
    const rows = rowsOf(only(resolveSchemaMenu(menu({ caps }), src)));
    held.caps = [1, 2];
    (rows.find((r) => r.key === 'caps/+') as MenuItemEntry).run();
    expect(onChange).not.toHaveBeenCalled();

    const { src: src2, held: held2, onChange: onChange2 } = store({ caps: [1, 2] });
    const remove = sub(rowsOf(only(resolveSchemaMenu(menu({ caps }), src2))).find((r) => r.key === 'caps/-')!);
    held2.caps = [1];
    (remove.entries[0] as MenuItemEntry).run();
    expect(onChange2).not.toHaveBeenCalled();
  });
});

describe('resolveSchemaMenu: a union holding no value', () => {
  const spread = leafOf<PrefUnion>({
    kind: 'union', name: 'Spread', tag: 'type', default: { type: 'linear', angle: 45, spread: 20 },
    variants: {
      linear: leafOf<PrefObject>({
        kind: 'object', name: 'Linear', default: { angle: 0, spread: 10 },
        children: { angle: pref.number('Angle', 0), spread: pref.number('Spread', 0) },
      }),
      radial: leafOf<PrefObject>({ kind: 'object', name: 'Radial', default: { radius: 1 }, children: { radius: pref.number('Radius', 1) } }),
    },
  });

  it('reads and edits as the union default, keeping the default\'s other fields', () => {
    const { src, onChange } = store({});
    const rows = rowsOf(only(resolveSchemaMenu(menu({ g: spread }), src)));
    expect(rows.slice(2).map((r) => (r as MenuNumberEntry).value)).toEqual([45, 20]);
    (rows[0] as MenuItemEntry).run();
    expect(onChange).not.toHaveBeenCalled();
    (rows[2] as MenuNumberEntry).set(30);
    expect(onChange).toHaveBeenLastCalledWith('g', { type: 'linear', angle: 30, spread: 20 });
  });
});

describe('resolveSchemaMenu: an alias of a leaf it sits in', () => {
  const alias = (of: string) => leafOf<PrefLeaf>({ kind: 'alias', name: '', of } as never);
  const holding = (children: PrefObject['children']) => leafOf<PrefObject>({ kind: 'object', name: 'O', default: {}, children });
  const keys = (es: readonly MenuEntry[]): unknown[] => es.map((e) => (e.kind === 'submenu' ? [e.key, keys(e.entries)] : e.key));
  const n = pref.number('N', 0);

  it('shows nothing, whether it leads back at once or through another', () => {
    expect(keys(resolveSchemaMenu(menu({ a: holding({ n, back: alias('a') }) }), store({}).src))).toEqual([['a', ['a.n']]]);
    const mutual = menu({ a: holding({ n, b: alias('b') }), b: holding({ n, a: alias('a') }) });
    expect(keys(resolveSchemaMenu(mutual, store({}).src))).toEqual([['a', ['a.n', ['a.b', ['b.n']]]], ['b', ['b.n', ['b.a', ['a.n']]]]]);
  });

  it('shows nothing in an entry of the list it names', () => {
    const list = leafOf<PrefList>({ kind: 'list', name: 'L', default: [], item: holding({ n, back: alias('list') }), minItems: 1, maxItems: 1 });
    const [e] = resolveSchemaMenu(menu({ list }), store({ list: [{}] }).src);
    expect(keys([rowsOf(e!)[0]!])).toEqual([['list.0', ['list.0.n']]]);
  });

  it('still shows a sibling, twice over', () => {
    const [, e] = resolveSchemaMenu(menu({ a: holding({ n }), b: holding({ one: alias('a'), two: alias('a') }) }), store({}).src);
    expect(keys([e!])).toEqual([['b', [['b.one', ['a.n']], ['b.two', ['a.n']]]]]);
  });
});
