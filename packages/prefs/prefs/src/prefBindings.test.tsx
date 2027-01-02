import { act, renderHook } from '@testing-library/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { PrefEnum, PrefGroup } from '@weasel-js/prefs-schema';
import { openPrefsSync } from './open';
import { type PrefChoiceValue, usePrefChoice, usePrefToggle } from './prefBindings';

const SCHEMA = {
  name: 'Test',
  children: {
    italic: {
      kind: 'boolean', name: 'Italic', description: '', default: false,
      encoding: { read: (stored: unknown) => stored === 'italic', write: (on: boolean) => (on ? 'italic' : 'normal') },
    },
    weight: {
      kind: 'enum', name: 'Weight', description: '', default: 'regular', options: [{ value: 'regular', label: 'Regular' }, { value: 'bold', label: 'Bold' }],
      encoding: { read: (stored: unknown) => (stored === 700 ? 'bold' : stored === 400 ? 'regular' : undefined), write: (option: string) => (option === 'bold' ? 700 : 400) },
    },
    snap: { kind: 'boolean', name: 'Snap', description: '', default: true, auto: { on: true } },
    order: { kind: 'enum', name: 'Order', description: '', default: 'batch', options: [{ value: 'batch', label: 'Batch' }, { value: 'status', label: 'Status' }], auto: { on: true } },
  },
} as const satisfies PrefGroup;

const open = () => openPrefsSync(SCHEMA, { storage: createMemoryAdapter(), prefix: 'p.' });

describe('usePrefToggle and usePrefChoice over an encoded leaf', () => {
  it('show the stored form decoded and store the control value encoded', () => {
    const store = open();
    const toggle = renderHook(() => usePrefToggle(store, 'italic'));
    act(() => toggle.result.current.onChange(true));
    expect(store.get('italic')).toBe('italic');
    expect(toggle.result.current.isSelected).toBe(true);

    const choice = renderHook(() => usePrefChoice(store, 'weight'));
    expect(choice.result.current.value).toBeNull();
    act(() => choice.result.current.onChange('bold'));
    expect(store.get('weight')).toBe(700);
    expect(choice.result.current.value).toBe('bold');
  });
});

describe('an encoded leaf holding nothing', () => {
  const option = (value: string) => ({ value, label: value });
  const { italic, weight } = SCHEMA.children;
  const ON = {
    name: 'Test',
    children: {
      mode: { kind: 'enum', name: 'Mode', description: '', default: 'light', options: [option('light'), option('dark')] },
      upright: { ...italic, default: true, encoding: { read: (stored: unknown) => stored !== 'italic', write: (on: boolean) => (on ? 'normal' : 'italic') } },
      scoped: { ...weight, scopes: [{ selector: 'mode' }] },
      auto: { ...weight, auto: { on: true, value: 700 } },
    },
  } as const satisfies PrefGroup;
  const reopen = (backing: Map<string, unknown>) =>
    openPrefsSync(ON, { storage: createMemoryAdapter(new Map(JSON.parse(JSON.stringify([...backing])))), prefix: 'p.' });

  it('reads as nothing from the store and as its default from a control', () => {
    const store = openPrefsSync(ON, { storage: createMemoryAdapter(), prefix: 'p.' });
    expect(store.get('upright')).toBeUndefined();
    expect(store.values()).toEqual({ mode: 'light', upright: undefined, scoped: undefined, auto: 700 });
    expect([store.isSet('upright'), store.isAtReset('upright')]).toEqual([false, true]);
    expect(renderHook(() => usePrefToggle(store, 'upright')).result.current.isSelected).toBe(true);
  });

  it('keeps an option with no value of its own at nothing beside one that has one', async () => {
    const backing = new Map<string, unknown>();
    const store = openPrefsSync(ON, { storage: createMemoryAdapter(backing), prefix: 'p.' });
    store.set('scoped', 700, { at: { mode: 'dark' } });
    await store.flush();
    for (const s of [store, reopen(backing)]) {
      expect([s.get('scoped'), s.get('scoped', { at: { mode: 'dark' } })]).toEqual([undefined, 700]);
    }
  });

  it('is pinned at nothing, not at its Auto', async () => {
    const backing = new Map<string, unknown>();
    const store = openPrefsSync(ON, { storage: createMemoryAdapter(backing), prefix: 'p.' });
    store.set('auto', undefined);
    await store.flush();
    for (const s of [store, reopen(backing)]) expect([s.get('auto'), s.isAuto('auto')]).toEqual([undefined, false]);
  });
});

describe('usePrefToggle and usePrefChoice over an auto leaf with no auto value', () => {
  it('show the default, never undefined', () => {
    const store = open();
    expect(store.get('snap')).toBeUndefined();
    expect(renderHook(() => usePrefToggle(store, 'snap')).result.current.isSelected).toBe(true);
    expect(renderHook(() => usePrefChoice(store, 'order')).result.current.value).toBe('batch');
  });
});

describe('usePrefChoice deselecting a scoped clearable leaf', () => {
  const option = (value: string) => ({ value, label: value });
  const schemaOf = (overrides?: Record<string, unknown>) => ({
    name: 'Test',
    children: {
      mode: { kind: 'enum', name: 'Mode', description: '', default: 'light', options: [option('light'), option('dark')] },
      size: { kind: 'number', name: 'Size', description: '', default: 2, clearable: true, scopes: [{ selector: 'mode', overrides }] },
    },
  }) as const satisfies PrefGroup;

  it.each([
    ['a shared value', undefined, { $by: 'mode', $in: { light: 8 }, $else: 4 }, 4],
    ['a value a closed list proposes', { light: 8, dark: 4 }, undefined, 4],
  ])('shows nothing over %s, across a reload, and leaves the other option', async (_, overrides, stored, dark) => {
    const backing = new Map<string, unknown>(stored ? [['p.size', stored]] : []);
    const schema = schemaOf(overrides);
    const store = openPrefsSync(schema, { storage: createMemoryAdapter(backing), prefix: 'p.' });
    const { result } = renderHook(() => usePrefChoice(store, 'size'));
    expect(result.current.value).toBe(8);
    act(() => result.current.onChange(null));
    expect(result.current.value).toBeNull();
    await store.close();
    const json = new Map(JSON.parse(JSON.stringify([...backing])) as [string, unknown][]);
    const again = openPrefsSync(schema, { storage: createMemoryAdapter(json), prefix: 'p.' });
    expect(again.get('size')).toBeUndefined();
    expect(again.get('size', { at: { mode: 'dark' } })).toBe(dark);
  });
});

describe('PrefChoiceValue', () => {
  type Weight = { kind: 'enum'; default: 'regular'; options: readonly [{ value: 'regular' }, { value: 'bold' }] };
  type Reading<V> = { read: (stored: unknown) => V; write: (option: string) => number };

  it('has null where an encoding, required or optional, may read no option', () => {
    expectTypeOf<PrefChoiceValue<Weight & { encoding: Reading<'bold' | undefined> }>>().toEqualTypeOf<'regular' | 'bold' | null>();
    expectTypeOf<PrefChoiceValue<Weight & { encoding?: Reading<'bold' | undefined> }>>().toEqualTypeOf<'regular' | 'bold' | null>();
    expectTypeOf<PrefChoiceValue<PrefEnum & { default: 'regular' }>>().toEqualTypeOf<string | null>();
  });

  it('has none where every read gives an option, or there is no encoding', () => {
    expectTypeOf<PrefChoiceValue<Weight & { encoding: Reading<'bold'> }>>().toEqualTypeOf<'regular' | 'bold'>();
    expectTypeOf<PrefChoiceValue<Weight & { encoding?: Reading<'bold'> }>>().toEqualTypeOf<'regular' | 'bold'>();
    expectTypeOf<PrefChoiceValue<Weight>>().toEqualTypeOf<'regular' | 'bold'>();
  });
});
