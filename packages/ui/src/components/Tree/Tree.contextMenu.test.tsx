import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Tree, type TreeNode } from './Tree';

afterEach(cleanup);

const NODES: TreeNode[] = [{ id: 'g', label: 'Group', children: [{ id: 'x', label: 'Ex' }] }];

// Asked for by keyboard, the event starts at the focused element; by pointer, at what is under it.
it.each([
  ['keyboard', (name: string) => screen.getByRole('treeitem', { name })],
  ['pointer', (name: string) => screen.getByText(name)],
])('reports a context menu asked for by %s once, for its own row', (_, from) => {
  const onRowContextMenu = vi.fn();
  render(<Tree aria-label="T" nodes={NODES} defaultExpandedIds={['g']} onRowContextMenu={onRowContextMenu} />);
  fireEvent.contextMenu(from('Ex'));
  fireEvent.contextMenu(from('Group'));
  expect(onRowContextMenu.mock.calls.map(([id]) => id as string)).toEqual(['x', 'g']);
});
