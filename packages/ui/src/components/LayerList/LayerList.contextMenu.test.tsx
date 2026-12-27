import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LayerList } from './LayerList';

it('reports a right-click on a row with its id', () => {
  const onRowContextMenu = vi.fn();
  render(<LayerList items={[{ id: 'n1', label: 'Rect' }]} onRowContextMenu={onRowContextMenu} />);
  fireEvent.contextMenu(screen.getByText('Rect'));
  expect(onRowContextMenu).toHaveBeenCalledWith('n1', expect.anything());
});

it('leaves a right-click in an open rename field to the browser', () => {
  const onRowContextMenu = vi.fn((_id: string, e: { preventDefault(): void }) => e.preventDefault());
  render(<LayerList items={[{ id: 'n1', label: 'Rect' }]} onRename={() => {}} onRowContextMenu={onRowContextMenu} />);
  fireEvent.doubleClick(screen.getByText('Rect'));
  expect(fireEvent.contextMenu(screen.getByRole('textbox'))).toBe(true);
  expect(onRowContextMenu).not.toHaveBeenCalled();
  expect(fireEvent.contextMenu(screen.getByRole('row'))).toBe(false);
  expect(onRowContextMenu).toHaveBeenCalledTimes(1);
});
