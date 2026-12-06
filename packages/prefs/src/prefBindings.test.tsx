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
      encoding: { read: (stored: unknown) => (stored === 700 ? 'bold' : 'regular'), write: (option: string) => (option === 'bold' ? 700 : 400) },
    },
    snap: { kind: 'boolean', name: 'Snap', description: '', default: true, auto: { on: true } },
    order: { kind: 'enum', name: 'Order', description: '', default: 'batch', options: [{ value: 'batch', label: 'Batch' }, { value: 'status', label: 'Status' }], auto: { on: true } },
  },
} as unknown as PrefGroup;

const open = () => openPrefsSync(SCHEMA, { storage: createMemoryAdapter(), prefix: 'p.' });

describe('usePrefToggle and usePrefChoice over an encoded leaf', () => {
  it('show the stored form decoded and store the control value encoded', () => {
    const store = open();
    const toggle = renderHook(() => usePrefToggle(store as never, 'italic' as never));
    act(() => toggle.result.current.onChange(true));
    expect(store.get('italic' as never)).toBe('italic');
    expect(toggle.result.current.isSelected).toBe(true);

    const choice = renderHook(() => usePrefChoice(store as never, 'weight' as never));
    act(() => choice.result.current.onChange('bold'));
    expect(store.get('weight' as never)).toBe(700);
    expect(choice.result.current.value).toBe('bold');
  });
});

describe('usePrefToggle and usePrefChoice over an auto leaf with no auto value', () => {
  it('show the default, never undefined', () => {
    const store = open();
    expect(store.get('snap' as never)).toBeUndefined();
    expect(renderHook(() => usePrefToggle(store as never, 'snap' as never)).result.current.isSelected).toBe(true);
    expect(renderHook(() => usePrefChoice(store as never, 'order' as never)).result.current.value).toBe('batch');
  });
});
