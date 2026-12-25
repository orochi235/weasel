import { describe, expect, it } from 'vitest';
import { labMenuEntryCommandId } from './headerMenuEntries';
import { labItemCommandId } from './labTypes';

describe('lab header command ids', () => {
  it('keeps a key without a slash or percent sign as written', () => {
    expect(labMenuEntryCommandId('menu', ['export', 'png'])).toBe('lab.item.menu/export/png');
    expect(labItemCommandId('my item')).toBe('lab.item.my item');
  });

  it('tells a flat row keyed export/png from row png of submenu export', () => {
    expect(labMenuEntryCommandId('menu', ['export/png'])).not.toBe(
      labMenuEntryCommandId('menu', ['export', 'png']),
    );
  });

  it('tells an item whose id has a slash from a row of the menu its id begins with', () => {
    expect(labItemCommandId('a/b')).not.toBe(labMenuEntryCommandId('a', ['b']));
  });

  it('tells a key holding the escape sequence from one holding the character it stands for', () => {
    expect(labMenuEntryCommandId('menu', ['a%2Fb'])).not.toBe(
      labMenuEntryCommandId('menu', ['a/b']),
    );
    expect(labItemCommandId('a%2Fb')).not.toBe(labItemCommandId('a/b'));
  });
});
