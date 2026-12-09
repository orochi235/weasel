import { describe, expect, it } from 'vitest';
import { icon } from '../icons.gen';
import { mergeContributions, suppressContributions } from './merge';
import type { TrialContribution } from './types';

const Glyph = icon('ui:add');

function toolbarItem(id: string): TrialContribution {
  return {
    id,
    region: 'toolbar',
    item: { icon: Glyph, label: id, onActivate: () => {} },
  };
}

describe('mergeContributions', () => {
  it('concatenates bundles in order', () => {
    const out = mergeContributions([toolbarItem('a')], [toolbarItem('b'), toolbarItem('c')]);
    expect(out.map((c) => c.id)).toEqual(['a', 'b', 'c']);
  });

  it('refuses an id holding the separator that keys a contribution’s inner sections', () => {
    expect(() => mergeContributions([toolbarItem('settings/Display')])).toThrow(
      /contribution id "settings\/Display" holds "\/"/,
    );
  });

  it('throws on a duplicate id, naming it', () => {
    expect(() => mergeContributions([toolbarItem('undo')], [toolbarItem('undo')])).toThrow(
      /duplicate contribution id "undo"/,
    );
  });

  it('tells a consumer replacing a built-in to give theirs another id, which suppress cannot free', () => {
    expect(() => mergeContributions([toolbarItem('undo')], [toolbarItem('undo')])).toThrow(
      /suppress the built-in and add yours under another id/,
    );
  });

  it('puts a contribution marked start ahead of the rest, built-ins included', () => {
    const out = mergeContributions(
      [toolbarItem('a'), toolbarItem('b')],
      [toolbarItem('c'), { ...toolbarItem('d'), start: true }],
    );
    expect(out.map((c) => c.id)).toEqual(['d', 'a', 'b', 'c']);
  });

  it('accepts no bundles', () => {
    expect(mergeContributions()).toEqual([]);
  });
});

describe('suppressContributions', () => {
  it('removes the named ids', () => {
    const out = suppressContributions(
      [toolbarItem('a'), toolbarItem('b'), toolbarItem('c')],
      ['b'],
    );
    expect(out.map((c) => c.id)).toEqual(['a', 'c']);
  });

  it('throws on an id that is not there', () => {
    expect(() => suppressContributions([toolbarItem('a')], ['snapshto'])).toThrow(
      /cannot suppress "snapshto"/,
    );
  });

  it('passes over an absent id it was told may come and go', () => {
    const out = suppressContributions([toolbarItem('a')], ['late'], new Set(['late']));
    expect(out.map((c) => c.id)).toEqual(['a']);
  });

  it('is a no-op for an empty suppress list', () => {
    const bundle = [toolbarItem('a')];
    expect(suppressContributions(bundle, [])).toEqual(bundle);
  });
});
