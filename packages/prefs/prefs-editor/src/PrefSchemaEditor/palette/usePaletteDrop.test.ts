import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { joinPath, nodeAt, type SchemaRoot, stillUnplaced } from '@weasel-js/prefs/edit';
import type { PaletteDrag } from './Palette';
import type { DropOutside } from '../structure/StructurePane';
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
    const { result } = renderHook(() => usePaletteDrop(ROOT, false, outside, { onChange: vi.fn(() => true), move, onExpandedChange: vi.fn(), onSelect: vi.fn() }));
    act(() => { result.current.onDrag(dragOf(flag, ['loose'])); });
    expect(outside.over).toHaveBeenCalledWith([flag], ['loose'], expect.anything());
    act(() => { result.current.onDrop(dragOf(flag, ['loose'])); });
    expect(outside.target).toHaveBeenCalledWith([flag], ['loose'], expect.anything());
    expect(move).toHaveBeenCalledWith(['loose'], { parentPath: 'view', index: 0 });
  });

  it('lands nothing once the schema has let go of what it carries, and asks about what stands in its place', () => {
    const outside: DropOutside = { over: vi.fn(() => true), target: vi.fn(() => ({ parentPath: 'view', index: 0 })), end: vi.fn() };
    const move = vi.fn();
    const landing = { onChange: vi.fn(() => true), move, onExpandedChange: vi.fn(), onSelect: vi.fn() };
    const { result, rerender } = renderHook(({ root }) => usePaletteDrop(root, false, outside, landing), { initialProps: { root: ROOT } });
    const turned = { name: 'Turned', children: {} };
    rerender({ root: { ...ROOT, children: { ...ROOT.children, loose: turned } } });
    act(() => { result.current.onDrag(dragOf(flag, ['loose'])); });
    expect(outside.over).toHaveBeenLastCalledWith([turned], ['loose'], expect.anything());
    rerender({ root: { name: 'Prefs', children: { view: ROOT.children.view! } } });
    act(() => { result.current.onDrag(dragOf(flag, ['loose'])); });
    expect(outside.over).toHaveBeenCalledTimes(1);
    expect(outside.end).toHaveBeenCalled();
    act(() => { result.current.onDrop(dragOf(flag, ['loose'])); });
    expect(outside.target).not.toHaveBeenCalled();
    expect(move).not.toHaveBeenCalled();
  });

  it('opens and selects nothing when the schema refuses the node', () => {
    const outside: DropOutside = { over: vi.fn(() => true), target: vi.fn(() => ({ parentPath: 'view', index: 0 })), end: vi.fn() };
    const landing = { onChange: vi.fn(() => false), move: vi.fn(), onExpandedChange: vi.fn(), onSelect: vi.fn() };
    const { result } = renderHook(() => usePaletteDrop(ROOT, false, outside, landing));
    act(() => { result.current.onDrop(dragOf(flag, undefined, 'fresh')); });
    expect(landing.onChange).toHaveBeenCalledTimes(1);
    expect(landing.onExpandedChange).not.toHaveBeenCalled();
    expect(landing.onSelect).not.toHaveBeenCalled();
  });

  it('keys a new leaf so its value lies inside no other leaf\'s', () => {
    const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 0 });
    const panel: PrefSection = { name: 'Rect', members: { size: num('Size'), box: { name: 'Box', members: {} } } };
    const outside: DropOutside = { over: vi.fn(() => true), target: vi.fn(() => ({ parentPath: 'box', index: 0 })), end: vi.fn() };
    const onChange = vi.fn((_next: SchemaRoot) => true);
    const { result } = renderHook(() => usePaletteDrop(panel, false, outside, { onChange, move: vi.fn(), onExpandedChange: vi.fn(), onSelect: vi.fn() }));
    act(() => { result.current.onDrop(dragOf(num('Width'), undefined, 'size.width')); });
    expect(nodeAt(onChange.mock.calls[0]![0], joinPath('box', 'size2.width'))).toBeDefined();
  });

  it('keys a new leaf from a host\'s key no schema takes, and the unplaced list lets go of it', () => {
    const outside: DropOutside = { over: vi.fn(() => true), target: vi.fn(() => ({ parentPath: 'view', index: 0 })), end: vi.fn() };
    const onChange = vi.fn((_next: SchemaRoot) => true);
    const { result } = renderHook(() => usePaletteDrop(ROOT, false, outside, { onChange, move: vi.fn(), onExpandedChange: vi.fn(), onSelect: vi.fn() }));
    act(() => { result.current.onDrop(dragOf(flag, undefined, 'line-width')); });
    act(() => { result.current.onDrop(dragOf(flag, undefined, 'pose.x')); });
    const [first, second] = onChange.mock.calls.map(([next]) => next);
    expect(nodeAt(first!, 'view/lineWidth')).toBe(flag);
    expect(nodeAt(second!, 'view/pose_x')).toBe(flag);
    expect(stillUnplaced({ name: '', children: { 'line-width': flag } }, first!)).toBeNull();
  });

  it('opens every branch a dropped group brings', () => {
    const outside: DropOutside = { over: vi.fn(() => true), target: vi.fn(() => ({ parentPath: 'view', index: 0 })), end: vi.fn() };
    const fx: PrefGroup = { name: 'Effects', children: { glow: { name: 'Glow', children: { on: flag } }, snap: flag } };
    const { result } = renderHook(() => {
      const [expanded, onExpandedChange] = useState(new Set<string>());
      return { expanded, ...usePaletteDrop(ROOT, false, outside, { onChange: () => true, move: vi.fn(), onExpandedChange, onSelect: vi.fn() }) };
    });
    act(() => { result.current.onDrop({ ...dragOf(flag, undefined, 'fx'), node: fx }); });
    expect([...result.current.expanded]).toEqual(['view', 'view/fx', 'view/fx/glow']);
  });
});
