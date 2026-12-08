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

  it('keep the action and the group they fire over the options’, and take a name from the options', () => {
    expect(pref.action('edit.undo', { action: 'edit.redo', name: 'Undo' } as object)).toMatchObject({ action: 'edit.undo', name: 'Undo' });
    expect(pref.actions('edit', { group: 'view' } as object)).toMatchObject({ group: 'edit', name: '' });
    expect(pref.group('View', {}, { name: 'Other' } as object).name).toBe('View');
  });
});
