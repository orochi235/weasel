import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Tree, type TreeNode } from './Tree';

afterEach(() => { cleanup(); });

const NODES: readonly TreeNode[] = [
  { id: 'fruit', label: 'Fruit', children: [{ id: 'apple', label: 'Apple' }, { id: 'banana', label: 'Banana' }] },
  { id: 'water', label: 'Water' },
];

const item = (name: string) => screen.getByRole('treeitem', { name });
const selected = () => screen.getAllByRole('treeitem').filter((el) => el.getAttribute('aria-selected') === 'true').map((el) => el.firstElementChild?.textContent);
const key = (k: string, opts: Partial<KeyboardEventInit> = {}) => fireEvent.keyDown(document.activeElement!, { key: k, ...opts });

function Picked({ follows }: { follows?: boolean }) {
  const [ids, setIds] = useState<Set<string>>(new Set(['apple']));
  return <Tree aria-label="Food" nodes={NODES} defaultExpandedIds={['fruit']} selectionMode="multiple"
    selectionFollowsFocus={follows} selectedIds={ids} onSelectionChange={setIds} />;
}

describe('Tree — the selection and the keys that move focus', () => {
  it('moves focus alone by default', () => {
    render(<Picked />);
    act(() => item('Apple').focus());
    key('ArrowDown');
    expect(document.activeElement).toBe(item('Banana'));
    expect(selected()).toEqual(['Apple']);
  });

  it('brings the selection along under selectionFollowsFocus', () => {
    render(<Picked follows />);
    act(() => item('Apple').focus());
    key('ArrowDown');
    expect(selected()).toEqual(['Banana']);
    key('End');
    expect(selected()).toEqual(['Water']);
    key('Home');
    expect(selected()).toEqual(['Fruit']);
  });

  it('extends a multiple selection with Shift, whether or not the selection follows focus', () => {
    for (const follows of [false, true]) {
      const { unmount } = render(<Picked follows={follows} />);
      fireEvent.click(screen.getByText('Apple'));
      // A click focuses the row in a browser; jsdom moves no focus.
      act(() => item('Apple').focus());
      key('ArrowDown', { shiftKey: true });
      key('ArrowDown', { shiftKey: true });
      expect(selected()).toEqual(['Apple', 'Banana', 'Water']);
      key('ArrowUp', { shiftKey: true });
      expect(selected()).toEqual(['Apple', 'Banana']);
      unmount();
    }
  });
});

describe('Tree — which rows a selection holds', () => {
  const ROWS: readonly TreeNode[] = ['a', 'b', 'c', 'd'].map((id) => ({ id, label: id.toUpperCase() }));
  const onSelectionChange = vi.fn();
  afterEach(() => { onSelectionChange.mockClear(); });
  const last = () => [...onSelectionChange.mock.lastCall![0] as Set<string>];

  it.each(['disabled', 'selectsAlone'] as const)('ends a Shift range short of a %s row focus reaches', (flag) => {
    render(<Tree aria-label="T" nodes={ROWS.map((n) => (n.id === 'c' ? { ...n, [flag]: true } : n))} selectionMode="multiple" />);
    fireEvent.click(screen.getByText('A'));
    act(() => item('A').focus());
    for (let i = 0; i < 3; i++) key('ArrowDown', { shiftKey: true });
    expect(selected()).toEqual(['A', 'B', 'D']);
    key('ArrowUp', { shiftKey: true });
    expect(document.activeElement).toBe(item('C'));
    expect(selected()).toEqual(['A', 'B']);
  });

  it('shows one row of several ids under single, and hands the rest back with multiple', () => {
    const tree = (selectionMode: 'single' | 'multiple') => (
      <Tree aria-label="T" nodes={ROWS} selectionMode={selectionMode} selectedIds={['gone', 'c', 'b']} onSelectionChange={onSelectionChange} />
    );
    const { rerender } = render(tree('single'));
    expect(selected()).toEqual(['B']);
    fireEvent.click(screen.getByText('B'));
    expect(last()).toEqual(['b']);
    rerender(tree('multiple'));
    expect(selected()).toEqual(['B', 'C']);
  });

  it('drops a selected row that became disabled, folded away or not, from a modified selection', () => {
    const nodes = (disabled: boolean): TreeNode[] => [{ id: 'g', label: 'G', children: [{ id: 'x', label: 'X', disabled }] }, ...ROWS];
    const tree = (disabled: boolean) => (
      <Tree aria-label="T" nodes={nodes(disabled)} selectionMode="multiple" selectedIds={['x', 'a']} onSelectionChange={onSelectionChange} />
    );
    const { rerender } = render(tree(false));
    rerender(tree(true));
    fireEvent.click(screen.getByText('B'), { ctrlKey: true, metaKey: true });
    expect(last()).toEqual(['a', 'b']);
  });
});
