import { describe, expect, it, vi } from 'vitest';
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
  const scopeOver = (values: Record<string, unknown>, over = leaves, writes = noWrites): PanelCellScope => {
    const records: PanelRecord[] = [{ valueAt: (path) => values[path] }];
    const none = new Set<string>();
    const source = panelSource({ records, leaves: over, selection: { current: [] }, writes, disabled: none, hidden: none });
    return { records, renderers: undefined, commit: () => {}, draft: () => {}, source, selectionKey: '', fields: [], disabled: none, hidden: none };
  };

  it('stops offering a reset once the value sits at the default its bounds hold it to', () => {
    expect(panelResets(leaves, scopeOver({ 'data.size': 20, 'data.capacity': 40 }))).toEqual(['data.size']);
    expect(panelResets(leaves, scopeOver({ 'data.size': 40, 'data.capacity': 40 }))).toEqual([]);
  });

  it('offers a section reset that frees a bounded leaf, settling the whole reset together', () => {
    const capacity = { kind: 'number', name: 'Capacity', description: '', default: 100 } as unknown as PrefLeaf;
    const section: PanelLeaf[] = [{ path: 'data.capacity', leaf: capacity }, { path: 'data.size', leaf: { ...size, default: 80 } as PrefLeaf }];
    expect(panelResets(section, scopeOver({ 'data.capacity': 40, 'data.size': 40 }, section))).toEqual(['data.capacity', 'data.size']);
  });

  describe('an alias drawn from another schema', () => {
    const direct: PanelLeaf = { path: 'data.size', leaf: { kind: 'number', name: 'Size', description: '', default: 20 } as PrefLeaf };
    const alias: PanelLeaf = { path: 'data.size', own: 'data.alias', leaf: { kind: 'number', name: 'Alias', description: '', default: 50 } as PrefLeaf };
    const resetting = (over: PanelLeaf[], value: number) => {
      const reset = vi.fn<LeafWrites['reset']>();
      const scope = scopeOver({ 'data.size': value }, over, { ...noWrites, reset });
      const due = panelResets(over, scope);
      scope.source.resetAs(due, 'x');
      return reset.mock.calls.map(([, at]) => at);
    };

    it("resets an alias row to its own schema's default", () => {
      expect(panelResets([alias], scopeOver({ 'data.size': 30 }, [direct, alias]))).toEqual(['data.alias']);
      expect(resetting([alias], 30)).toEqual([[alias]]);
      expect(panelResets([alias], scopeOver({ 'data.size': 50 }, [direct, alias]))).toEqual([]);
    });

    it('writes once a path where a section holds a leaf and its alias, as the leaf drawn there', () => {
      const scope = scopeOver({ 'data.size': 30 }, [direct, alias]);
      expect(panelResets([direct, alias], scope)).toEqual(['data.size']);
      expect(resetting([direct, alias], 30)).toEqual([[direct]]);
    });
  });
});
