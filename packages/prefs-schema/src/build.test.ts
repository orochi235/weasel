import { describe, expect, it } from 'vitest';
import { pref } from './build';

describe('the builders’ own arguments', () => {
  it('keep the name and default they are given over the same fields in a wider options object', () => {
    const rest = { description: 'Grid size', default: 'large', name: 'Other', kind: 'string' };
    const built = pref.number('Grid size', 10, rest);
    expect(built).toMatchObject({ kind: 'number', name: 'Grid size', description: 'Grid size', default: 10 });
    const choice = pref.enum('Mode', 'a', ['a', 'b'], { default: 'c', name: 'Other' } as object);
    expect(choice).toMatchObject({ kind: 'enum', name: 'Mode', default: 'a' });
  });

  it('make no leaf clearable, since its default would go unread', () => {
    const rest = { description: 'Line width', clearable: true } as object;
    for (const built of [pref.number('Width', 2, rest), pref.enum('Mode', 'a', ['a'], rest), pref.ramp('Colors', 'warm', { warm: ['#f00'] }, rest)]) {
      expect(built).toHaveProperty('description', 'Line width');
      expect(built).not.toHaveProperty('clearable');
    }
  });

  it('keep the action and the group they fire over the options’, and take a name from the options', () => {
    expect(pref.action('edit.undo', { action: 'edit.redo', name: 'Undo' } as object)).toMatchObject({ action: 'edit.undo', name: 'Undo' });
    expect(pref.actions('edit', { group: 'view' } as object)).toMatchObject({ group: 'edit', name: '' });
    expect(pref.group('View', {}, { name: 'Other' } as object).name).toBe('View');
  });
});

describe('an enum option given as its value alone', () => {
  it('is labeled with its first letter raised, a letter outside the basic plane included', () => {
    expect(pref.enum('Mode', 'fast', ['fast']).options[0]!.label).toBe('Fast');
    expect(pref.enum('Script', '𐐨x', ['𐐨x']).options[0]!.label).toBe('𐐀x');
  });
});
