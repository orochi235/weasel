import { describe, expect, it } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs';
import { heirAfter as heir, rowsAround } from './heirAfter';

const leaf = (name: string) => ({ kind: 'boolean', name, description: '', default: false }) as const;
const ROOT: PrefGroup = {
  name: 'Prefs',
  children: {
    view: { name: 'View', children: { grid: leaf('Grid'), snap: leaf('Snap'), hints: leaf('Hints') } },
    text: { name: 'Text', children: { sharp: leaf('Sharp') } },
  },
};
const OPEN = new Set(['view', 'text']);
const DEEP: PrefGroup = {
  name: 'Prefs',
  children: { view: { name: 'View', children: { grid: { name: 'Grid', children: { major: leaf('Major') } } } } },
};

const heirAfter = (root: PrefGroup, expanded: ReadonlySet<string>, paths: readonly string[], filtered?: ReadonlySet<string>) =>
  heir(root, rowsAround(root, paths, expanded, false), paths, filtered);

describe('heirAfter: the row the selection passes to when rows are removed', () => {
  it('is the next sibling', () => {
    expect(heirAfter(ROOT, OPEN, ['view/snap'])).toBe('view/hints');
  });

  it('is the row above for the last child, and the parent for an only child', () => {
    expect(heirAfter(ROOT, OPEN, ['view/hints'])).toBe('view/snap');
    expect(heirAfter(ROOT, OPEN, ['text/sharp'])).toBe('text');
  });

  it('skips what goes with the removed rows, and passes over a folded branch to its own row', () => {
    expect(heirAfter(ROOT, OPEN, ['view/grid', 'view/snap'])).toBe('view/hints');
    expect(heirAfter(ROOT, new Set(['text']), ['text'])).toBe('view');
  });

  it('is the folded row holding what is removed, when the removed rows are not drawn', () => {
    expect(heirAfter(ROOT, new Set(['text']), ['view/snap'])).toBe('view');
    expect(heirAfter(ROOT, new Set(), ['view/grid', 'text/sharp'])).toBe('view');
    expect(heirAfter(DEEP, new Set(['view']), ['view/grid/major'])).toBe('view/grid');
  });

  it('is a row the filter leaves drawn', () => {
    const ALP: PrefGroup = { name: 'Prefs', children: { g: { name: 'G', children: { alpha: leaf('Alpha'), beta: leaf('Beta'), alpine: leaf('Alpine') } } } };
    expect(heirAfter(ALP, new Set(['g']), ['g/alpha'], new Set(['g', 'g/alpha', 'g/alpine']))).toBe('g/alpine');
  });

  it('is null when nothing is left', () => {
    expect(heirAfter(ROOT, OPEN, ['view', 'text'])).toBeNull();
  });

  it('stays in the tree the removed rows are drawn in', () => {
    const mixed: PrefGroup = { name: 'Prefs', children: { odd: leaf('Odd'), view: { name: 'View', children: {} }, even: leaf('Even') } };
    expect(heirAfter(mixed, new Set(), ['view'])).toBeNull();
    expect(heirAfter(mixed, new Set(), ['odd'])).toBe('even');
    expect(heirAfter(mixed, new Set(), ['odd', 'even'])).toBeNull();
    expect(heir(mixed, rowsAround(mixed, ['view'], new Set(), true), ['view'])).toBe('even');
  });
});
