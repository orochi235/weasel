import { act, renderHook } from '@testing-library/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { openPrefsSync } from './open';
import { usePrefChoice, usePrefToggle } from './prefBindings';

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
