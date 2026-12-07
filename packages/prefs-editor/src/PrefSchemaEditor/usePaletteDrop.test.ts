import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { joinPath, nodeAt } from '@weasel-js/prefs/edit';
import type { PaletteDrag } from './Palette';
import type { DropOutside } from './StructurePane';
import { usePaletteDrop } from './usePaletteDrop';

const flag: PrefLeaf = { kind: 'boolean', name: 'Grid', description: '', default: false };
const ROOT: PrefGroup = { name: 'Prefs', children: { view: { name: 'View', as: 'page', children: { grid: flag } }, loose: flag } };

const dragOf = (node: PrefLeaf, from?: readonly string[], key = 'loose'): PaletteDrag => ({
  item: { id: 'x', label: node.name, icon: 'ui:formLabel' as never, key, make: () => node }, node, ...(from ? { from } : {}), x: 1, y: 1,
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

  it('keys a new leaf so its value lies inside no other leaf\'s', () => {
    const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 0 });
    const panel: PrefSection = { name: 'Rect', members: { size: num('Size'), box: { name: 'Box', members: {} } } };
    const outside: DropOutside = { over: vi.fn(() => true), target: vi.fn(() => ({ parentPath: 'box', index: 0 })), end: vi.fn() };
    const onChange = vi.fn();
    const { result } = renderHook(() => usePaletteDrop(panel, false, outside, { onChange, move: vi.fn(), onExpandedChange: vi.fn(), onSelect: vi.fn() }));
    act(() => { result.current.onDrop(dragOf(num('Width'), undefined, 'size.width')); });
    expect(nodeAt(onChange.mock.calls[0]![0], joinPath('box', 'size2.width'))).toBeDefined();
  });
});
