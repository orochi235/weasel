import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Tree, type TreeNode } from './Tree';
import { isApplePlatform } from '@weasel-js/gestures';

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };

afterEach(() => { cleanup(); });

const NODES: readonly TreeNode[] = [
  {
    id: 'fruit', label: 'Fruit', children: [
      { id: 'apple', label: 'Apple' },
      { id: 'citrus', label: 'Citrus', children: [{ id: 'lemon', label: 'Lemon' }] },
    ],
  },
  { id: 'veg', label: 'Vegetables', children: [{ id: 'kale', label: 'Kale' }] },
  { id: 'water', label: 'Water' },
];

const item = (name: string) => screen.getByRole('treeitem', { name });
const twisty = (name: string) => item(name).querySelector('[data-tree-twisty]')!;

describe('Tree — a modified twisty click folds every branch', () => {
  it.each([['Cmd/Ctrl', MOD], ['Shift', { shiftKey: true }]])(
    '%s opens every branch from a closed one and closes every one from an open one, in one change, touching no selection or action',
    (_, mods) => {
      const onExpandedChange = vi.fn();
      const onSelectionChange = vi.fn();
      const onAction = vi.fn();
      const { rerender } = render(
        <Tree aria-label="Food" nodes={NODES} expandedIds={[]} onExpandedChange={onExpandedChange}
          selectionMode="multiple" onSelectionChange={onSelectionChange} onAction={onAction} />,
      );
      fireEvent.click(twisty('Vegetables'), mods);
      expect(onExpandedChange).toHaveBeenCalledTimes(1);
      expect(onExpandedChange).toHaveBeenLastCalledWith(new Set(['fruit', 'citrus', 'veg']));

      rerender(
        <Tree aria-label="Food" nodes={NODES} expandedIds={['fruit', 'citrus', 'veg']} onExpandedChange={onExpandedChange}
          selectionMode="multiple" onSelectionChange={onSelectionChange} onAction={onAction} />,
      );
      fireEvent.click(twisty('Citrus'), mods);
      expect(onExpandedChange).toHaveBeenCalledTimes(2);
      expect(onExpandedChange).toHaveBeenLastCalledWith(new Set());
      expect(onSelectionChange).not.toHaveBeenCalled();
      expect(onAction).not.toHaveBeenCalled();
    },
  );

  it('folds one branch on a plain twisty click, and every one by a modified click on a foldBy="leading" mark', () => {
    render(<Tree aria-label="Food" nodes={NODES} foldBy="leading" pressFolds={false} />);
    fireEvent.click(twisty('Vegetables'));
    expect(item('Vegetables')).toHaveAttribute('aria-expanded', 'true');
    expect(item('Fruit')).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(twisty('Fruit'), { shiftKey: true });
    expect(item('Citrus')).toHaveAttribute('aria-expanded', 'true');
    expect(item('Vegetables')).toHaveAttribute('aria-expanded', 'true');
  });

  it('leaves a disabled branch as it was, and does nothing in a disabled tree', () => {
    const nodes: TreeNode[] = [NODES[0]!, { ...NODES[1]!, disabled: true }];
    const { rerender } = render(<Tree aria-label="Food" nodes={nodes} />);
    fireEvent.click(twisty('Fruit'), MOD);
    expect(item('Citrus')).toHaveAttribute('aria-expanded', 'true');
    expect(item('Vegetables')).toHaveAttribute('aria-expanded', 'false');

    const onExpandedChange = vi.fn();
    rerender(<Tree aria-label="Food" nodes={nodes} disabled onExpandedChange={onExpandedChange} />);
    fireEvent.click(twisty('Fruit'), MOD);
    expect(onExpandedChange).not.toHaveBeenCalled();
  });
});
