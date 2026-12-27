/** A drag over the part of a tree its scroller clips away. jsdom lays nothing out, so rects are stubbed. */
import { createRef } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { Tree, type TreeNode } from './Tree';
import type { TreeDropHandle } from './useOutsideDrop';

afterEach(cleanup);

const NODES: TreeNode[] = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: id.toUpperCase() }));

it('goes to what is outside the tree, and drops on none of its hidden rows', () => {
  const calls = { onMove: vi.fn(), onDragOutside: vi.fn(() => true), onDropOutside: vi.fn() };
  const drop = createRef<TreeDropHandle>();
  renderWithIcons(<div data-testid="scroller" style={{ overflowY: 'auto' }}><Tree aria-label="T" nodes={NODES} dropRef={drop} {...calls} /></div>);
  const scroller = screen.getByTestId('scroller');
  scroller.getBoundingClientRect = () => new DOMRect(0, 0, 200, 60);
  Object.defineProperty(scroller, 'clientHeight', { value: 60 });
  const tree = screen.getByRole('tree');
  tree.setPointerCapture = vi.fn();
  tree.releasePointerCapture = vi.fn();
  tree.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
  const rows = screen.getAllByRole('treeitem').map((li) => li.firstElementChild!);
  rows.forEach((row, i) => { row.getBoundingClientRect = () => new DOMRect(0, i * 20, 200, 20); });

  expect(drop.current!.targetAt({ x: 50, y: 50 })).not.toBeNull();
  expect(drop.current!.targetAt({ x: 50, y: 78 })).toBeNull();

  fireEvent.pointerDown(rows[0]!, { pointerId: 1, button: 0, clientX: 50, clientY: 10 });
  fireEvent.pointerMove(document, { pointerId: 1, buttons: 1, clientX: 50, clientY: 78 });
  expect(calls.onDragOutside).toHaveBeenLastCalledWith(['a'], { x: 50, y: 78 }, 'move');
  expect(document.querySelector('[data-drop]')).toBeNull();
  fireEvent.pointerUp(document, { pointerId: 1, clientX: 50, clientY: 78 });
  expect(calls.onDropOutside).toHaveBeenCalledWith(['a'], { x: 50, y: 78 }, 'move');
  expect(calls.onMove).not.toHaveBeenCalled();
});
