import { describe, expect, it } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs';
import { toTreeNodes } from './structureRows';

const num = { kind: 'number', name: 'R', description: '', default: 0 } as const;
const ROOT: PrefGroup = {
  name: 'Root',
  children: {
    shape: { kind: 'object', name: 'Shape', description: '', default: {}, children: { r: num } },
    many: { kind: 'list', name: 'Many', description: '', default: [], item: { kind: 'object', name: 'One', description: '', default: {}, children: { r: num } } },
    plain: num,
  },
};

describe('toTreeNodes', () => {
  it('gives every leaf a glyph, with or without fields under it', () => {
    const rows = toTreeNodes(ROOT, null, new Set());
    const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
    expect(byId.shape!.leading).toBeTruthy();
    expect(byId.shape!.children).toHaveLength(1);
    expect(byId.many!.leading).toBeTruthy();
    expect(byId.plain!.leading).toBeTruthy();
  });

  it('lists an actions leaf\'s actions in the order the leaf saves', () => {
    const root: PrefGroup = { name: 'Root', children: { bar: { kind: 'actions', name: 'Bar', description: '', default: undefined, group: 'g', order: ['b', 'a'] } } };
    const actions = [{ key: 'a', label: 'A', group: 'g' }, { key: 'b', label: 'B', group: 'g' }];
    const [bar] = toTreeNodes(root, null, new Set(), undefined, undefined, actions);
    expect(bar!.children!.map((row) => row.id)).toEqual(['bar#b', 'bar#a']);
  });

  it('gives a layout pointer\'s row the tooltip of the setting it points at', () => {
    const over: PrefGroup = { name: '', children: { view: { name: 'View', children: { snap: { kind: 'boolean', name: 'Snap', description: 'Snap to the grid.', default: false } } } } };
    const layout: PrefGroup = { name: '', children: { snap: { kind: 'alias', name: '', description: '', default: undefined, of: 'view.snap' } as never } };
    const [row] = toTreeNodes(layout, null, new Set(), undefined, over);
    expect(row!.tooltip).toBe('Snap to the grid.');
  });
});
