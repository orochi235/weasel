import type { PrefEntryApplied, PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { entryConditions, type EntryAt } from './entry';

const item = {
  kind: 'object', name: 'Step', description: '', default: {},
  children: { size: { kind: 'number', name: 'Size', description: '', default: 0 } },
} as PrefLeaf;
const applied = (sets: Partial<Record<'disabled' | 'hidden' | 'active', string[]>>): EntryAt =>
  (it) => ({ item: it, disabled: new Set(sets.disabled), hidden: new Set(sets.hidden), active: new Set(sets.active) }) as PrefEntryApplied;

describe('entryConditions', () => {
  it('answers every field of a disabled entry disabled, though the paths name none of them', () => {
    const told = entryConditions({ path: 'steps', disabled: true, disabledAt: () => false }, 'steps.0', item, {});
    expect(told.disabled).toBe(true);
    expect(told.disabledAt?.('steps.0.size')).toBe(true);
  });

  it('answers the fields of an entry its own conditions disable disabled', () => {
    const told = entryConditions({ path: 'steps', entryAt: applied({ disabled: ['steps.0'] }) }, 'steps.0', item, {});
    expect(told.disabledAt?.('steps.0.size')).toBe(true);
  });

  it('tells an entry hidden for every entry, or by its own conditions, that it is hidden', () => {
    expect(entryConditions({ path: 'steps', hiddenAt: (at) => at === 'steps.*' }, 'steps.0', item, {}).hidden).toBe(true);
    expect(entryConditions({ path: 'steps', entryAt: applied({ hidden: ['steps.0'] }) }, 'steps.0', item, {}).hidden).toBe(true);
    expect(entryConditions({ path: 'steps', hiddenAt: () => false }, 'steps.0', item, {}).hidden).toBe(false);
  });
});
