import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import type { PaletteDrag } from './Palette';
import type { DropOutside } from './StructurePane';
import { usePaletteDrop } from './usePaletteDrop';

const flag: PrefLeaf = { kind: 'boolean', name: 'Grid', description: '', default: false };
const ROOT: PrefGroup = { name: 'Prefs', children: { view: { name: 'View', as: 'page', children: { grid: flag } }, loose: flag } };

const dragOf = (node: PrefLeaf, from?: readonly string[]): PaletteDrag => ({
  item: { id: 'x', label: node.name, icon: 'ui:formLabel' as never, key: 'loose', make: () => node }, node, ...(from ? { from } : {}), x: 1, y: 1,
});

describe('usePaletteDrop', () => {
  it('asks the place outside about a drag of held nodes with their paths, as a move', () => {
    const outside: DropOutside = { over: vi.fn(() => true), target: vi.fn(() => ({ parentPath: 'view', index: 0 })), end: vi.fn() };
    const move = vi.fn();
    const { result } = renderHook(() => usePaletteDrop(ROOT, false, outside, { onChange: vi.fn(), move, onExpandedChange: vi.fn(), onSelect: vi.fn() }));
    act(() => { result.current.onDrag(dragOf(flag, ['loose'])); });
    expect(outside.over).toHaveBeenCalledWith([flag], ['loose'], expect.anything());
    act(() => { result.current.onDrop(dragOf(flag, ['loose'])); });
    expect(outside.target).toHaveBeenCalledWith([flag], ['loose'], expect.anything());
    expect(move).toHaveBeenCalledWith(['loose'], { parentPath: 'view', index: 0 });
  });
});
