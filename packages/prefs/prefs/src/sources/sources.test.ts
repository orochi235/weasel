import { describe, expect, it, vi } from 'vitest';
import { AUTO, type ResetWrite } from '../autoReset';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs-schema';
import { sourceIsAtReset, sourceLeafIsAtReset, sourceResetPlan } from './policy';
import { createSelectionSource, type SelectionSourceInput } from './selectionSource';
import { createRecordSource, createValuesSource } from './valuesSource';

const SCHEMA = {
  name: 'Settings',
  children: {
    view: {
      name: 'View',
      resettable: true,
      children: {
        gap: { kind: 'number', name: 'Gap', description: '', default: 4, auto: { on: true } },
        grid: { kind: 'boolean', name: 'Grid', description: '', default: true },
        note: { kind: 'note', name: 'Note', description: '', default: '' },
      },
    },
  },
} as unknown as PrefGroup;

describe('createValuesSource', () => {
  it('reads a leaf as shown, with its auto state only where the owner keeps one', () => {
    const kept = createValuesSource(SCHEMA, () => ({ view: { gap: 9 } }), () => {}, { auto: new Set(['view.gap']), onAutoChange: () => {} });
    expect(kept.valueAt('view.gap')).toEqual({ value: 9, mixed: false, each: [9], auto: true });
    expect(kept.valueAt('view.grid')).toEqual({ value: true, mixed: false, each: [true] });
    const plain = createValuesSource(SCHEMA, () => ({ view: { gap: 9 } }), () => {});
    expect(plain.autoAt('view.gap')).toBeUndefined();
  });

  it('resets a group leaf by leaf: unpinning through onAutoChange, pinning through onChange', () => {
    const onChange = vi.fn();
    const onAutoChange = vi.fn();
    const source = createValuesSource(SCHEMA, () => ({ view: { gap: 9, grid: false } }), onChange, { auto: new Set(), onAutoChange });
    source.reset(['view']);
    expect(onAutoChange.mock.calls).toEqual([['view.gap', true]]);
    expect(onChange.mock.calls).toEqual([['view.grid', true]]);
    source.write('view.gap', AUTO);
    expect(onAutoChange).toHaveBeenLastCalledWith('view.gap', true);
  });

  it('writes a leaf once when the paths reset overlap', () => {
    const onChange = vi.fn();
    const onReset = vi.fn();
    createValuesSource(SCHEMA, () => ({ view: { grid: false } }), onChange).reset(['view', 'view.grid']);
    expect(onChange.mock.calls).toEqual([['view.grid', true]]);
    createValuesSource(SCHEMA, () => ({ view: { grid: false } }), () => {}, { onReset }).reset(['view.grid', 'view']);
    expect(onReset.mock.calls).toEqual([['view.grid']]);
  });

  it('pins a leaf that starts pinned when a reset finds it auto, then writes its default', () => {
    const PINNED = { name: '', children: { size: { kind: 'number', name: 'Size', description: '', default: 10, auto: {} } } } as unknown as PrefGroup;
    const calls: unknown[] = [];
    const source = createValuesSource(PINNED, () => ({}), (path, value) => calls.push(['set', path, value]), {
      auto: new Set(['size']),
      onAutoChange: (path, next) => calls.push(['auto', path, next]),
    });
    source.reset(['size']);
    expect(calls).toEqual([['auto', 'size', false], ['set', 'size', 10]]);
  });

  it("judges reset by the owner's isAtReset where given, not by the value shown", () => {
    const onReset = vi.fn();
    const grid = (SCHEMA as unknown as { children: { view: { children: { grid: PrefLeaf } } } }).children.view.children.grid;
    const off = createValuesSource(SCHEMA, () => ({}), () => {}, { onReset, isAtReset: (path) => path !== 'view.grid' });
    expect(sourceLeafIsAtReset(off, 'view.grid', grid)).toBe(false);
    off.reset(['view']);
    expect(onReset.mock.calls).toEqual([['view.grid']]);
    const at = createValuesSource(SCHEMA, () => ({ view: { grid: false } }), () => {}, { isAtReset: () => true });
    expect(sourceLeafIsAtReset(at, 'view.grid', grid)).toBe(true);
  });

  it('ignores AUTO written at a leaf the owner says cannot be auto, as setAuto does', () => {
    const onAutoChange = vi.fn();
    const source = createValuesSource(SCHEMA, () => ({}), () => {}, { auto: new Set(), onAutoChange, canAuto: () => false });
    source.write('view.gap', AUTO);
    source.setAuto!('view.gap', true);
    expect(onAutoChange).not.toHaveBeenCalled();
  });
});

describe('createValuesSource update', () => {
  it('moves a leaf holding nothing from the default it shows', () => {
    const set = vi.fn();
    createValuesSource(SCHEMA, () => ({}), set).update('view.gap', (prev) => (typeof prev === 'number' ? prev + 2 : prev));
    expect(set).toHaveBeenCalledWith('view.gap', 6);
  });
});

describe('createValuesSource reads through its getter', () => {
  it('answers from the values the getter holds now, not those it held when built', () => {
    let values: unknown = { view: { gap: 2 } };
    const source = createValuesSource(SCHEMA, () => values, () => {});
    expect(source.valueAt('view.gap').value).toBe(2);
    values = { view: { gap: 5 } };
    expect(source.valueAt('view.gap').value).toBe(5);
  });

  it('shows the default for a leaf holding nothing', () => {
    expect(createValuesSource(SCHEMA, () => ({}), () => {}).valueAt('view.gap').value).toBe(4);
  });
});

describe('createRecordSource', () => {
  it('reads a value as held, and a mixed path as mixed', () => {
    const leaf = { kind: 'number', name: 'Size', description: '', default: 3 } as PrefLeaf;
    const source = createRecordSource({ 'tools.size': leaf }, { 'tools.size': 7 }, () => {}, { mixed: new Set(['tools.other']) });
    expect(source.valueAt('tools.size')).toEqual({ value: 7, mixed: false, each: [7] });
    expect(source.valueAt('tools.other').mixed).toBe(true);
  });

  it('reads a path named like an Object.prototype member as holding nothing', () => {
    const source = createRecordSource({}, { 'tools.size': 7 }, () => {});
    expect(source.valueAt('toString')).toEqual({ value: undefined, mixed: false, each: [undefined] });
  });
});

describe('createSelectionSource', () => {
  const size = { kind: 'number', name: 'Size', description: '', default: 12 } as PrefLeaf;
  const targets = (held: Array<number | undefined>) => {
    const write = vi.fn();
    const reset = vi.fn();
    const source = createSelectionSource({ leaves: { size }, read: () => held, write, reset });
    return { source, write, reset };
  };

  it('reads one value per target, shared or mixed', () => {
    expect(targets([3, 3]).source.valueAt('size')).toEqual({ value: 3, mixed: false, each: [3, 3] });
    expect(targets([3, 4]).source.valueAt('size')).toEqual({ value: undefined, mixed: true, each: [3, 4] });
  });

  it('reads two paints that paint the same as one, whatever defaults each leaves out', () => {
    const paint = { kind: 'paint', name: 'Fill', default: { color: '#000000' } } as PrefLeaf;
    const read = (held: unknown[]) => createSelectionSource({ leaves: { paint }, read: () => held, write: () => {}, reset: () => {} });
    const shared = read([{ color: '#ff0000' }, { kind: 'solid', color: '#ff0000ff', opacity: 1 }]).valueAt('paint');
    expect([shared.mixed, shared.value]).toEqual([false, { color: '#ff0000' }]);
    expect(read([{ color: '#ff0000' }, { color: '#ff0000', opacity: 0.5 }]).valueAt('paint').mixed).toBe(true);
  });

  it('shows a target holding nothing as `shown` says', () => {
    expect(targets([undefined]).source.valueAt('size').value).toBe(12);
    const unset = createSelectionSource({ leaves: { size }, read: () => [undefined], shown: () => undefined, write: () => {}, reset: () => {} });
    expect(unset.valueAt('size').value).toBeUndefined();
  });

  it('writes through `write`, a draft marked so', () => {
    const { source, write } = targets([1]);
    source.write('size', 5, { draft: true });
    expect(write.mock.calls[0]![0]).toBe('size');
    expect(write.mock.calls[0]![1](1)).toBe(5);
    expect(write.mock.calls[0]![2]).toEqual({ draft: true });
  });

  it('hands an update both arguments, so each target derives its value from its own fields', () => {
    const { source, write } = targets([1]);
    const fn = vi.fn((prev: unknown, siblings?: Record<string, unknown>) => (siblings?.width as number) ?? prev);
    source.update('size', fn);
    expect(write.mock.calls[0]![1](1, { width: 30 })).toBe(30);
    expect(fn).toHaveBeenLastCalledWith(1, { width: 30 });
  });

  it('resets only what is not at its reset, under the leaf name', () => {
    const at = targets([12, 12]);
    at.source.reset(['size']);
    expect(at.reset).not.toHaveBeenCalled();
    const off = targets([3, 12]);
    off.source.reset(['size']);
    expect(off.reset.mock.calls[0]![1]).toBe('Size');
    expect(off.reset.mock.calls[0]![0].map((w: { path: string }) => w.path)).toEqual(['size']);
  });
});

describe('an encoded leaf of a selection', () => {
  const italic = {
    kind: 'boolean', name: 'Italic', description: '', default: false,
    encoding: { read: (held: unknown) => held === 'italic', write: (on: boolean) => (on ? 'italic' : undefined) },
  } as unknown as PrefLeaf;

  it.each<[string, SelectionSourceInput['shown']]>([
    ['the default', undefined],
    ['nothing', (_, held) => held],
  ])('is at its reset once a reset removed it, shown as %s', (_, shown) => {
    let held: unknown[] = ['italic', 'italic'];
    const reset = vi.fn((plan: readonly ResetWrite[]) => { held = held.map(() => plan[0]!.value); });
    const source = createSelectionSource({ leaves: { italic }, read: () => held, ...(shown ? { shown } : {}), write: () => {}, reset });
    expect(source.isAtReset?.('italic')).toBe(false);
    source.reset(['italic']);
    expect(held).toEqual([undefined, undefined]);
    expect(source.isAtReset?.('italic')).toBe(true);
    source.reset(['italic']);
    expect(reset).toHaveBeenCalledOnce();
    held = [undefined, 'italic'];
    expect(source.isAtReset?.('italic')).toBe(false);
  });
});

describe('createValuesSource over another schema', () => {
  const CODE = { name: 'Layout', children: { grid: { kind: 'alias', name: 'Grid', description: '', default: undefined, of: 'view.grid' } } } as unknown as PrefGroup;

  it('skips held alias paths during a group reset but allows a direct target reset', () => {
    const values = createValuesSource(CODE, () => ({ view: { grid: false } }), vi.fn(), { over: SCHEMA });
    const source = { ...values, stateAt: (path: string) => ({ enabled: path !== 'grid', shown: true, active: false }) };
    expect(sourceResetPlan(source, ['grid', ''])).toEqual([]);
    expect(sourceResetPlan(source, ['view.grid'])).toMatchObject([{ path: 'view.grid', value: true }]);
  });

  it("resets an alias row's target, found through `over` as a read finds it", () => {
    const onChange = vi.fn();
    const source = createValuesSource(CODE, () => ({ view: { grid: false } }), onChange, { over: SCHEMA });
    expect(source.valueAt('view.grid').value).toBe(false);
    source.reset(['view.grid']);
    expect(onChange.mock.calls).toEqual([['view.grid', true]]);
  });

  it('finds the target through `over` when the alias sits at its own path', () => {
    const OVER = { name: 'Settings', children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: true, auto: {} } } } as unknown as PrefGroup;
    const SAME = { name: 'Layout', children: { grid: { kind: 'alias', name: '', description: '', default: undefined, of: 'grid' } } } as unknown as PrefGroup;
    const onChange = vi.fn();
    const onAutoChange = vi.fn();
    const source = createValuesSource(SAME, () => ({ grid: false }), onChange, { over: OVER, auto: new Set(), onAutoChange });
    expect(source.autoAt('grid')).toBe(false);
    source.reset(['grid']);
    expect(onChange.mock.calls).toEqual([['grid', true]]);
  });
});

describe('an alias whose target shares its path with a layout leaf', () => {
  it('resets to what the schema the alias points into says', () => {
    const size = (value: number) => ({ kind: 'number', name: 'Size', description: '', default: value });
    const LAYOUT = { name: 'Layout', children: { size: size(20), sizeControl: { kind: 'alias', name: '', description: '', default: undefined, of: 'size' } } } as unknown as PrefGroup;
    const OVER = { name: 'Settings', children: { size: size(10) } } as unknown as PrefGroup;
    const source = createValuesSource(LAYOUT, () => ({ size: 20 }), vi.fn(), { over: OVER });
    expect(sourceResetPlan(source, ['sizeControl'])).toMatchObject([{ path: 'size', value: 10 }]);
    expect(sourceResetPlan(source, ['size'])).toEqual([]);
    expect(sourceResetPlan(source, [''])).toEqual([]);
  });

  const number = (value: number) => ({ kind: 'number', name: 'Size', description: '', default: value });
  const flag = { kind: 'boolean', name: 'Flag', description: '', default: true };
  const alias = (of: string) => ({ kind: 'alias', name: '', description: '', default: undefined, of });

  it("reads the target at its own default, in a group's reset and in its row's", () => {
    const LAYOUT = { name: 'Layout', children: { size: number(20), more: { name: 'More', children: { sizeControl: alias('size') } } } } as unknown as PrefGroup;
    const OVER = { name: 'Settings', children: { size: number(10) } } as unknown as PrefGroup;
    const target = OVER.children.size as PrefLeaf;
    const onChange = vi.fn();
    const empty = createValuesSource(LAYOUT, () => ({}), onChange, { over: OVER });
    expect([sourceIsAtReset(empty, 'more'), sourceLeafIsAtReset(empty, 'size', target)]).toEqual([true, true]);
    empty.reset(['more']);
    expect(onChange).not.toHaveBeenCalled();
    const held = createValuesSource(LAYOUT, () => ({ size: 20 }), onChange, { over: OVER });
    expect([sourceIsAtReset(held, 'more'), sourceLeafIsAtReset(held, 'size', target)]).toEqual([false, false]);
    held.reset([{ path: 'size', leaf: target }]);
    held.reset(['more']);
    expect(onChange.mock.calls).toEqual([['size', 10], ['size', 10]]);
  });

  it('resets the target of the path asked for, not that of another alias sitting there', () => {
    const LAYOUT = { name: 'Layout', children: { grid: alias('view.grid'), view: { name: 'View', children: { grid: alias('view.snap') } } } } as unknown as PrefGroup;
    const OVER = { name: 'Settings', children: { view: { name: 'View', children: { grid: flag, snap: flag } } } } as unknown as PrefGroup;
    const onChange = vi.fn();
    const source = createValuesSource(LAYOUT, () => ({ view: { grid: false, snap: false } }), onChange, { over: OVER });
    source.reset(['view.grid']);
    source.reset(['grid']);
    expect(onChange.mock.calls).toEqual([['view.grid', true], ['view.grid', true]]);
  });
});

describe('record source fields', () => {
  const number = { kind: 'number', name: 'Size', description: '', default: 8 } as const;

  it('passes the values nested beside a field to an update', () => {
    const values = { width: 3, height: 4, 'tools.size': 5, 'tools.depth': 6, 'tools.style.weight': 7 };
    const source = createRecordSource({ width: number, 'tools.size': number }, values, vi.fn());
    const edit = vi.fn(() => 9);
    source.update('width', edit);
    source.update('tools.size', edit);
    const tools = { size: 5, depth: 6, style: { weight: 7 } };
    expect(edit.mock.calls).toEqual([[3, { width: 3, height: 4, tools }], [5, tools]]);
  });

  it('writes the default on reset when an unset field is shown as empty', () => {
    const write = vi.fn();
    const source = createRecordSource({ width: number }, {}, write);
    expect(source.isAtReset?.('width')).toBe(false);
    source.reset(['width']);
    expect(write).toHaveBeenCalledExactlyOnceWith('width', 8);
  });
});

it('uses a supplied alias leaf for reads, relative edits, and resets', () => {
  const own = { kind: 'number', name: 'Size', description: '', default: 10 } as const;
  const leaf = { ...own, default: 20 };
  const write = vi.fn();
  const reset = vi.fn();
  const selection = createSelectionSource({ leaves: { size: own }, read: () => [undefined], write: () => {}, reset });
  const values = createValuesSource({ name: 'Layout', children: { size: own } }, () => ({}), write);
  for (const source of [selection, values]) {
    expect(source.valueAt('size', leaf).value).toBe(20);
    expect(source.isAtReset?.('size', leaf)).toBe(true);
  }
  values.update('size', (value) => Number(value) + 2, { leaf });
  expect(write).toHaveBeenCalledWith('size', 22);
  const held = createSelectionSource({ leaves: { size: own }, read: () => [10], write: () => {}, reset });
  held.reset([{ path: 'size', leaf }]);
  expect(reset).toHaveBeenCalledWith([{ path: 'size', leaf, value: 20 }], 'Size');
});

it('removes an explicit encoding of the default on reset', () => {
  const leaf = {
    kind: 'boolean', name: 'Visible', description: '', default: true,
    encoding: { read: (held: unknown) => held !== 'hidden', write: (visible: boolean) => visible ? undefined : 'hidden' },
  } as const;
  const reset = vi.fn();
  const selection = createSelectionSource({ leaves: { visible: leaf }, read: () => [true], write: () => {}, reset });
  const write = vi.fn();
  const values = createValuesSource({ name: 'Settings', children: { visible: leaf } }, () => ({ visible: true }), write);
  for (const source of [selection, values]) {
    expect(source.isAtReset?.('visible')).toBe(false);
    source.reset(['visible']);
  }
  expect(reset).toHaveBeenCalledWith([{ path: 'visible', leaf, value: undefined }], 'Visible');
  expect(write).toHaveBeenCalledWith('visible', undefined);
});
