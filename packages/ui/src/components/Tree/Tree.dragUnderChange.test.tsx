/** A drag over a tree that changes under it: what is carried, marked, opened, and dropped goes by the tree as it is now. */
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { Tree, type TreeNode, type TreeProps } from './Tree';
import type { TreeDropHandle } from './useOutsideDrop';

const ROW = 24;
const NODES: TreeNode[] = [
  { id: 'g', label: 'G', children: [{ id: 'x', label: 'X' }] },
  ...['a', 'b', 'c'].map((id) => ({ id, label: id.toUpperCase() })),
];
const changed = (id: string, to: Partial<TreeNode>) => NODES.map((n) => (n.id === id ? { ...n, ...to } : n));

beforeEach(() => {
  // By document order at the time of asking, since the tree measures its rows as it commits.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const rows = [...document.querySelectorAll('[role="treeitem"]')].map((li) => li.firstElementChild);
    const [top, height] = this.role === 'tree' || this.getAttribute('role') === 'tree' ? [0, rows.length * ROW] : [rows.indexOf(this) * ROW, ROW];
    return { top, height, left: 0, width: 200, right: 200, bottom: top + height, x: 0, y: top } as DOMRect;
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup(props: Partial<TreeProps> = {}) {
  const calls = { onMove: vi.fn(), onDropOutside: vi.fn(), onDragOutside: vi.fn(() => true), onExpandedChange: vi.fn() };
  const tree = (over: Partial<TreeProps> = {}) => <Tree aria-label="T" nodes={NODES} expandedIds={[]} {...calls} {...props} {...over} />;
  const view = renderWithIcons(tree());
  return { ...calls, rerender: (over: Partial<TreeProps>) => { view.rerender(tree(over)); } };
}

const item = (name: string) => screen.getByRole('treeitem', { name });
const at = (clientY: number, buttons = 1) => ({ pointerId: 1, pointerType: 'mouse', button: 0, buttons, clientX: 100, clientY });
const press = (name: string) => { fireEvent.pointerDown(item(name).firstElementChild!, at(item(name).firstElementChild!.getBoundingClientRect().top + 12)); };
const move = (y: number) => { fireEvent.pointerMove(document, at(y)); };
const release = (y: number) => { fireEvent.pointerUp(document, at(y, 0)); };
const marked = () => [...document.querySelectorAll('[data-drop]')].map((el) => `${(el as HTMLElement).dataset.treeId} ${(el as HTMLElement).dataset.drop}`);

const OFF = 300;
const TOP = 2;

describe('what a drag carries', () => {
  it('ends when the tree stops taking moves, and a shelf outside gets nothing', () => {
    const { onDropOutside, onDragOutside, rerender } = setup();
    press('A');
    move(OFF);
    rerender({ onMove: undefined });
    expect(onDragOutside).toHaveBeenLastCalledWith(['a'], null, 'move');
    release(OFF);
    expect(onDropOutside).not.toHaveBeenCalled();
  });

  it.each(['immovable', 'disabled'] as const)('leaves behind a row that turned %s', (flag) => {
    const { onMove, rerender } = setup({ selectionMode: 'multiple', selectedIds: ['a', 'b'] });
    press('A');
    move(TOP);
    rerender({ nodes: changed('a', { [flag]: true }) });
    release(TOP);
    expect(onMove).toHaveBeenCalledWith(['b'], { parentId: null, index: 0 });
  });

  it('carries nothing once the one row pressed turned immovable', () => {
    const { onMove, rerender } = setup();
    press('A');
    move(TOP);
    rerender({ nodes: changed('a', { immovable: true }) });
    expect(marked()).toEqual([]);
    release(TOP);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('is drawn only while every row it picked up is in the tree', () => {
    const { rerender } = setup({ selectionMode: 'multiple', selectedIds: ['a', 'b'] });
    press('A');
    move(TOP);
    expect(item('A')).toHaveAttribute('data-dragging');
    rerender({ nodes: NODES.filter((n) => n.id !== 'b') });
    expect(item('A')).not.toHaveAttribute('data-dragging');
    expect(screen.getAllByText('A')).toHaveLength(1);
    rerender({});
    expect(item('A')).toHaveAttribute('data-dragging');
    release(TOP);
  });

  it('tells a place outside it has left, though the tree no longer has its `onDragOutside`', () => {
    const { onDragOutside, rerender } = setup();
    press('A');
    move(OFF);
    rerender({ onDragOutside: undefined });
    expect(onDragOutside).toHaveBeenLastCalledWith(['a'], null, 'move');
    release(OFF);
  });

  it('lands nowhere, in the tree or outside it, while a row it carries is gone', () => {
    const { onMove, onDropOutside, rerender } = setup({ selectionMode: 'multiple', selectedIds: ['a', 'b'] });
    for (const y of [TOP, OFF]) {
      rerender({});
      press('A');
      move(y);
      rerender({ nodes: NODES.filter((n) => n.id !== 'b') });
      release(y);
    }
    expect(onMove).not.toHaveBeenCalled();
    expect(onDropOutside).not.toHaveBeenCalled();
  });
});

describe('a row pressed and changed before it drags', () => {
  it.each([
    ['removed', NODES.filter((n) => n.id !== 'a')],
    ['made immovable', changed('a', { immovable: true })],
  ])('drags none of the selection it was in once %s', (_, nodes) => {
    const { onMove, rerender } = setup({ selectionMode: 'multiple', selectedIds: ['a', 'b'] });
    press('A');
    rerender({ nodes });
    move(TOP);
    expect(document.querySelector('[data-dragging], [data-drop]')).toBeNull();
    release(TOP);
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe('where a drag is let go', () => {
  it('in the tree after a last move outside, moves the row', () => {
    const { onMove, onDropOutside } = setup();
    press('C');
    move(OFF);
    release(TOP);
    expect(onMove).toHaveBeenCalledWith(['c'], { parentId: null, index: 0 });
    expect(onDropOutside).not.toHaveBeenCalled();
  });

  it('outside after a last move in the tree, asks there and drops there', () => {
    const { onMove, onDropOutside } = setup();
    press('C');
    move(TOP);
    release(OFF);
    expect(onDropOutside).toHaveBeenCalledWith(['c'], { x: 100, y: OFF }, 'move');
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe('a drag from outside held still', () => {
  it('marks the row now under it, which is where its drop lands', () => {
    const drop = createRef<TreeDropHandle>();
    const { rerender } = setup();
    const held = { externalDrag: { x: 100, y: 26 }, dropRef: drop };
    rerender(held);
    expect(marked()).toEqual(['a before']);
    rerender({ ...held, expandedIds: ['g'] });
    expect(marked()).toEqual(['x before']);
    expect(drop.current!.targetAt(held.externalDrag)).toEqual({ parentId: 'g', index: 0 });
    rerender({ ...held, expandedIds: ['g'], canDrop: () => false });
    expect(marked()).toEqual([]);
    rerender({});
    expect(marked()).toEqual([]);
  });
});

describe('a drag held still', () => {
  it('marks the row now under it, once a branch above opens or `canDrop` changes', () => {
    const { rerender, onMove } = setup();
    press('C');
    move(26);
    expect(marked()).toEqual(['a before']);
    rerender({ expandedIds: ['g'] });
    expect(marked()).toEqual(['x before']);
    rerender({ expandedIds: ['g'], canDrop: () => false });
    expect(marked()).toEqual([]);
    rerender({ expandedIds: ['g'] });
    release(26);
    expect(onMove).toHaveBeenCalledWith(['c'], { parentId: 'g', index: 0 });
  });

  it('asks nothing of what is outside when the tree renders again', () => {
    const { rerender, onDragOutside } = setup();
    press('C');
    move(OFF);
    const asked = onDragOutside.mock.calls.length;
    rerender({ expandedIds: ['g'] });
    rerender({ expandedIds: [] });
    expect(onDragOutside).toHaveBeenCalledTimes(asked);
  });

  it.each([['with a render', true], ['with none', false]])('opens no branch that has come to refuse the drop, %s', (_, renders) => {
    vi.useFakeTimers();
    let takes = true;
    const { rerender, onExpandedChange } = setup({ canDrop: () => takes });
    press('C');
    move(12);
    expect(marked()).toEqual(['g into']);
    takes = false;
    if (renders) rerender({});
    act(() => { vi.advanceTimersByTime(700); });
    expect(marked()).toEqual([]);
    expect(onExpandedChange).not.toHaveBeenCalled();
  });

  it('opens a disabled branch it rests on once that branch is enabled', () => {
    vi.useFakeTimers();
    const { rerender, onExpandedChange } = setup({ nodes: changed('g', { disabled: true }) });
    press('C');
    move(12);
    act(() => { vi.advanceTimersByTime(700); });
    expect(onExpandedChange).not.toHaveBeenCalled();
    rerender({ nodes: NODES });
    move(13);
    act(() => { vi.advanceTimersByTime(700); });
    expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(new Set(['g']));
  });
});
