import { describe, expect, it } from 'vitest';
import type { PrefLeaf } from '@weasel-js/prefs';
import type { PanelLeaf, PanelRecord } from './model';
import { panelResets, type PanelCellScope } from './panelCells';
import { panelSource, type LeafWrites } from './panelSource';

describe('panelResets', () => {
  const size = {
    kind: 'number', name: 'Size', description: '', default: 100, maxAt: (read: (p: string) => unknown) => read('data.capacity'),
  } as unknown as PrefLeaf;
  const leaves: PanelLeaf[] = [{ path: 'data.size', leaf: size }];
  const noWrites: LeafWrites = { commit: () => {}, draft: () => {}, reset: () => {} };
  const scopeOver = (values: Record<string, unknown>): PanelCellScope => {
    const records: PanelRecord[] = [{ valueAt: (path) => values[path] }];
    const none = new Set<string>();
    const source = panelSource({ records, leaves, selection: { current: [] }, writes: noWrites, disabled: none, hidden: none });
    return { records, renderers: undefined, commit: () => {}, draft: () => {}, source, selectionKey: '', fields: [], disabled: none, hidden: none };
  };

  it('stops offering a reset once the value sits at the default its bounds hold it to', () => {
    expect(panelResets(leaves, scopeOver({ 'data.size': 20, 'data.capacity': 40 }))).toEqual(['data.size']);
    expect(panelResets(leaves, scopeOver({ 'data.size': 40, 'data.capacity': 40 }))).toEqual([]);
  });
});
