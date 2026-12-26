/** A drag held still over a tree while a wheel scrolls the box around it. jsdom lays nothing out, so rects are stubbed. */
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { Tree, type TreeNode, type TreeProps } from './Tree';

afterEach(cleanup);

const NODES: TreeNode[] = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: id.toUpperCase(), children: [] }));
const ROW = 20;
const AT = { x: 50, y: 50 };

/** The tree in a scroller, and `scrollBy`, which moves its rows up and says so as a browser does. */
function setup(props: Partial<TreeProps>) {
  renderWithIcons(<div data-testid="scroller"><Tree aria-label="T" nodes={NODES} {...props} /></div>);
  const tree = screen.getByRole('tree');
  tree.setPointerCapture = vi.fn();
  tree.releasePointerCapture = vi.fn();
  let scrolled = 0;
  tree.getBoundingClientRect = () => new DOMRect(0, -scrolled, 200, NODES.length * ROW);
  const rows = screen.getAllByRole('treeitem').map((li) => li.firstElementChild!);
  rows.forEach((row, i) => { row.getBoundingClientRect = () => new DOMRect(0, i * ROW - scrolled, 200, ROW); });
  const scrollBy = (by: number) => {
    scrolled += by;
    fireEvent.scroll(screen.getByTestId('scroller'));
  };
  return { rows, scrollBy };
}
const marked = () => document.querySelector('[data-drop]')?.getAttribute('data-tree-id');

it('moves the mark of a drag from outside to the row now under it', () => {
  const { scrollBy } = setup({ externalDrag: AT });
  act(() => { scrollBy(0); });
  expect(marked()).toBe('c');
  scrollBy(ROW);
  expect(marked()).toBe('d');
});

it('moves the mark of a drag of its own row to the row now under it', () => {
  const { rows, scrollBy } = setup({ onMove: vi.fn() });
  fireEvent.pointerDown(rows[0]!, { pointerId: 1, button: 0, clientX: 50, clientY: 10 });
  fireEvent.pointerMove(document, { pointerId: 1, buttons: 1, clientX: AT.x, clientY: AT.y });
  expect(marked()).toBe('c');
  scrollBy(ROW);
  expect(marked()).toBe('d');
  fireEvent.pointerUp(document, { pointerId: 1, clientX: AT.x, clientY: AT.y });
});
