/** What Alt+arrows carry, and where a move that has to open a branch first lands. */
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { applyMove } from './Tree.fixtures';
import { Tree, type TreeNode } from './Tree';

afterEach(cleanup);

const item = (name: string) => screen.getByRole('treeitem', { name });
const key = (k: string, name: string) => {
  act(() => item(name).focus());
  fireEvent.keyDown(item(name), { key: k, altKey: true });
};

describe('Alt+arrows on a row beneath a selected one', () => {
  const NODES: TreeNode[] = [{
    id: 'top', label: 'Top', children: [
      { id: 'a', label: 'A', children: [] },
      { id: 'p', label: 'P', children: [{ id: 'b', label: 'B' }, { id: 'c', label: 'C' }] },
      { id: 'z', label: 'Z' },
    ],
  }];
  const setup = (selectedIds: string[], start = NODES) => {
    const onMove = vi.fn();
    function Live() {
      const [nodes, setNodes] = useState<readonly TreeNode[]>(start);
      return (
        <Tree aria-label="T" nodes={nodes} expandedIds={['top', 'a', 'p']} selectionMode="multiple" selectedIds={selectedIds}
          onMove={(ids, target) => { onMove(ids, target); setNodes((n) => applyMove(n, ids, target)); }} />
      );
    }
    renderWithIcons(<Live />);
    return onMove;
  };

  it.each([
    ['ArrowUp', { parentId: 'top', index: 0 }],
    ['ArrowDown', { parentId: 'top', index: 3 }],
    ['ArrowLeft', { parentId: null, index: 1 }],
    ['ArrowRight', { parentId: 'a', index: 0 }],
  ])('%s moves the selected ancestor, and focus stays on the row', (k, target) => {
    const onMove = setup(['p', 'c']);
    key(k, 'C');
    expect(onMove.mock.calls).toEqual([[['p'], target]]);
    expect(document.activeElement).toBe(item('C'));
  });

  it('moves every selected row that shares the ancestor\'s parent', () => {
    const onMove = setup(['a', 'p', 'c']);
    key('ArrowDown', 'C');
    expect(onMove).toHaveBeenCalledWith(['a', 'p'], { parentId: 'top', index: 3 });
  });

  it('moves the ancestor alone when the rest of the selection sits elsewhere', () => {
    const onMove = setup(['p', 'c', 'q'], [...NODES, { id: 'q', label: 'Q' }]);
    key('ArrowUp', 'C');
    expect(onMove).toHaveBeenCalledWith(['p'], { parentId: 'top', index: 0 });
  });
});
