import { act, renderHook } from '@testing-library/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { describe, expect, it, vi } from 'vitest';
import { usePref, usePrefGroup, usePrefsState } from './react';
import { openPrefsSync } from './open';
import type { PrefGroup } from '@weasel-js/prefs-schema';

const SCHEMA = {
  name: 'Test',
  children: {
    grid: { kind: 'boolean', name: 'Grid', description: '', default: true },
    density: { kind: 'number', name: 'Density', description: '', default: 72, min: 4, max: 288, auto: { value: 96 } },
  },
} satisfies PrefGroup;

const open = () => openPrefsSync(SCHEMA, { storage: createMemoryAdapter(), prefix: 'p.' });

describe('usePref', () => {
  it('reads the leaf and re-renders when it changes', () => {
    const store = open();
    const { result } = renderHook(() => usePref(store, 'density'));
    expect(result.current[0]).toBe(72);
    act(() => result.current[1](100));
    expect(result.current[0]).toBe(100);
    expect(store.get('density')).toBe(100);
  });

  it('takes a functional update', () => {
    const store = open();
    const { result } = renderHook(() => usePref(store, 'density'));
    act(() => result.current[1]((d) => d + 1));
    expect(result.current[0]).toBe(73);
  });

  it('composes two functional updates in one act', () => {
    const store = open();
    const { result } = renderHook(() => usePref(store, 'density'));
    act(() => {
      result.current[1]((d) => d + 1);
      result.current[1]((d) => d + 1);
    });
    expect(result.current[0]).toBe(74);
  });

  it('hears a write made through another binding', () => {
    const store = open();
    const a = renderHook(() => usePref(store, 'grid'));
    const b = renderHook(() => usePref(store, 'grid'));
    act(() => a.result.current[1](false));
    expect(b.result.current[0]).toBe(false);
  });
});

describe('usePrefsState', () => {
  it("hands a form the store's isAtReset, which reads a value the selection does not show", () => {
    const schema = {
      name: 'T',
      children: {
        mode: { kind: 'enum', name: 'Mode', description: '', default: 'dark', options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }] },
        size: { kind: 'number', name: 'Size', description: '', default: 4, scopes: [{ selector: 'mode' }], defaultScope: { $by: 'mode', $in: { dark: 8, light: 4 } } },
      },
    } satisfies PrefGroup;
    const store = openPrefsSync(schema, { storage: createMemoryAdapter(), prefix: 'p.' });
    const { result } = renderHook(() => usePrefsState(store));
    expect(result.current.form.isAtReset('size')).toBe(true);
    act(() => store.set('size', 9, { at: { mode: 'light' } }));
    expect(result.current.form.isAtReset('size')).toBe(false);
  });

  it('returns the tree, the unset paths, a setter and a reset, for PrefsForm', () => {
    const store = open();
    const { result } = renderHook(() => usePrefsState(store));
    expect(result.current.values).toEqual({ grid: true, density: 72 });
    expect(result.current.unset).toEqual(new Set(['grid', 'density']));
    act(() => result.current.set('grid', false));
    expect(result.current.values).toEqual({ grid: false, density: 72 });
    expect(result.current.unset).toEqual(new Set(['density']));
    act(() => result.current.reset('grid'));
    expect(result.current.values.grid).toBe(true);
  });

  it("returns setAuto for PrefsForm's onAutoChange: true unpins a leaf, false pins it at its value", () => {
    const store = open();
    const { result } = renderHook(() => usePrefsState(store));
    expect(result.current.auto.has('density')).toBe(false);
    act(() => result.current.setAuto('density', true));
    expect(result.current.auto.has('density')).toBe(true);
    expect(result.current.values.density).toBe(96);
    act(() => result.current.setAuto('density', false));
    expect(result.current.auto.has('density')).toBe(false);
    expect(store.stored()).toEqual({ density: 96 });
    act(() => result.current.set('density', 90));
    act(() => result.current.reset('density'));
    expect(result.current.unset.has('density')).toBe(true);
    expect(result.current.values.density).toBe(72);
  });

  it('hears a leaf binding', () => {
    const store = open();
    const tree = renderHook(() => usePrefsState(store));
    const leaf = renderHook(() => usePref(store, 'density'));
    act(() => leaf.result.current[1](10));
    expect(tree.result.current.values.density).toBe(10);
  });

  it('returns the raw stored records, and hears an orphan record change', async () => {
    const backing = new Map<string, unknown>([['p.stray', 'x']]);
    const store = openPrefsSync(SCHEMA, { storage: createMemoryAdapter(backing), prefix: 'p.' });
    const { result } = renderHook(() => usePrefsState(store));
    expect(result.current.stored).toEqual({ stray: 'x' });
    await act(async () => {
      await createMemoryAdapter(backing).set('p.other', 2);
      await Promise.resolve();
    });
    expect(result.current.stored).toEqual({ stray: 'x', other: 2 });
  });

  it('returns the scopes and a write at a selection, for PrefsForm', () => {
    const schema = {
      name: 'Split',
      children: {
        mode: {
          kind: 'enum', name: 'Mode', description: '', default: 'dark',
          options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }],
        },
        gap: { kind: 'number', name: 'Gap', description: '', default: 4, scopes: [{ selector: 'mode' }] },
      },
    } satisfies PrefGroup;
    const store = openPrefsSync(schema, { storage: createMemoryAdapter(), prefix: 'p.' });
    const { result } = renderHook(() => usePrefsState(store));
    expect(result.current.scopes.get('gap')).toEqual({ $by: 'mode', $in: {} });
    act(() => result.current.setAt('gap', 9, { mode: 'light' }));
    expect(result.current.scopes.get('gap')).toEqual({ $by: 'mode', $in: { light: 9 } });
    expect(result.current.values.gap).toBe(4);
    const held = result.current.scopes;
    act(() => result.current.set('mode', 'light'));
    expect(result.current.values.gap).toBe(9);
    expect(result.current.scopes.get('gap')).toBe(held.get('gap'));
  });

  it('binds a form through `form`, under the props\' own names', () => {
    const store = open();
    const { result, rerender } = renderHook(() => usePrefsState(store));
    const { form } = result.current;
    expect(form.schema).toBe(store.schema);
    expect(form.values).toBe(result.current.values);
    act(() => form.onChange('density', 90));
    expect(store.get('density')).toBe(90);
    act(() => result.current.form.onAutoChange('density', true));
    expect(result.current.form.auto.has('density')).toBe(true);
    // `grid` declares no `auto`, so it is never auto.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    act(() => result.current.form.onAutoChange('grid', true));
    warn.mockRestore();
    expect(store.isAuto('grid')).toBe(false);
    act(() => result.current.form.onChange('grid', false));
    expect(store.isSet('grid')).toBe(true);
    act(() => result.current.form.onReset('grid'));
    expect(store.isSet('grid')).toBe(false);
    const held = result.current.form;
    rerender();
    expect(result.current.form).toBe(held);
  });
});

describe('usePrefGroup', () => {
  const num = (name: string, def: number) => ({ kind: 'number', name, description: '', default: def }) as const;
  const BOXED = {
    name: 'Test',
    children: {
      grp: {
        name: 'Group',
        children: {
          box: { kind: 'object', name: 'Box', description: '', default: { w: 1, h: 2 }, children: { w: num('W', 1), h: num('H', 2) } },
          zoom: num('Zoom', 1),
        },
      },
    },
  } satisfies PrefGroup;

  it('merges a patch into an object leaf, keeping the fields it leaves out', () => {
    const store = openPrefsSync(BOXED, { storage: createMemoryAdapter(), prefix: 'p.' });
    act(() => store.set('grp.box', { w: 3, h: 4 }));
    const { result } = renderHook(() => usePrefGroup(store, 'grp'));
    act(() => result.current[1]({ box: { w: 5 }, zoom: 2 }));
    expect(store.get('grp.box')).toEqual({ w: 5, h: 4 });
    expect(store.get('grp.zoom')).toBe(2);
  });
});

it('reads stable empty values for nested and action-only groups', () => {
  const store = openPrefsSync({
    name: 'Test',
    children: {
      help: { name: 'Help', children: {
        empty: { name: 'Empty', children: {} },
        run: { name: 'Run', children: { action: { kind: 'action', name: 'Run', description: '', default: undefined, action: 'test.run' } } },
      } },
    },
  } satisfies PrefGroup, { storage: createMemoryAdapter(), prefix: '' });
  const { result, rerender } = renderHook(() => usePrefGroup(store, 'help'));
  const values = result.current[0];
  expect(values).toEqual({ empty: {}, run: {} });
  rerender();
  expect(result.current[0]).toBe(values);
});

it.each([[false, false], [true, false], [false, true]])('applies a group patch under the effective selector (selector first: %s, locked: %s)', (first, locked) => {
  const schema = {
    name: 'Test',
    children: { group: { name: 'Group', children: {
      mode: { kind: 'enum', name: 'Mode', description: '', default: 'dark', options: [
        { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' },
      ] },
      gap: { kind: 'number', name: 'Gap', description: '', default: 4, scopes: [{ selector: 'group.mode' }] },
    } } },
  } satisfies PrefGroup;
  const store = openPrefsSync(schema, locked ? {
    layers: [
      { name: 'user', storage: createMemoryAdapter() },
      { name: 'project', values: { 'group.mode': 'dark' }, locks: ['group.mode'], canLock: true },
    ],
    writes: 'user',
  } : { storage: createMemoryAdapter(), prefix: '' });
  const { result } = renderHook(() => usePrefGroup(store, 'group'));
  const changes = vi.fn();
  store.subscribe(changes);
  act(() => result.current[1](first ? { mode: 'light', gap: 10 } : { gap: 10, mode: 'light' }));
  expect(result.current[0]).toEqual({ mode: locked ? 'dark' : 'light', gap: 10 });
  expect(changes).toHaveBeenCalledOnce();
});

it('lifts scalar-backed objects and replaces map and union fields in a group patch', () => {
  const num = { kind: 'number', name: 'Number', description: '', default: 1 } as const;
  const store = openPrefsSync({
    name: 'Test',
    children: { group: { name: 'Group', children: {
      stroke: {
        kind: 'object', name: 'Stroke', description: '', default: { paint: '#000' },
        fromScalar: (paint: unknown) => typeof paint === 'string' ? { paint } : {},
        children: {
          paint: { kind: 'string', name: 'Paint', description: '', default: '#000' },
          width: num,
        },
      },
      box: {
        kind: 'object', name: 'Box', description: '', default: {},
        children: {
          sizes: { kind: 'map', name: 'Sizes', description: '', default: {}, item: num },
          shape: {
            kind: 'union', name: 'Shape', description: '', tag: 'type' as const, default: { type: 'circle' },
            variants: { circle: { kind: 'object', name: 'Circle', description: '', default: {}, children: { radius: num } },
              square: { kind: 'object', name: 'Square', description: '', default: {}, children: { side: num } } },
          },
        },
      },
    } } },
  } satisfies PrefGroup, { storage: createMemoryAdapter(), prefix: '' });
  store.set('group.stroke', '#0f0');
  store.set('group.box', { sizes: { a: 1, b: 2 }, shape: { type: 'circle', radius: 2 } });
  const { result } = renderHook(() => usePrefGroup(store, 'group'));
  if (false) {
    // @ts-expect-error A union replacement needs its discriminator.
    result.current[1]({ box: { shape: { radius: 4 } } });
  }
  act(() => result.current[1]({ stroke: { width: 2 }, box: { sizes: { a: 1 }, shape: { type: 'square', side: 3 } } }));
  expect(store.get('group.stroke')).toEqual({ paint: '#0f0', width: 2 });
  expect(store.get('group.box')).toEqual({ sizes: { a: 1 }, shape: { type: 'square', side: 3 } });
});
