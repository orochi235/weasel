import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(cleanup);

it('drops a number row\'s draft once typing settles back on the value it began from, so closing writes nothing', () => {
  const set = vi.fn();
  const entries: MenuEntry[] = [{ kind: 'number', key: 'zoom', label: 'Zoom', value: 10, min: 1, max: 20, step: 1, set }];
  const { unmount } = render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />);
  const field = screen.getByRole('spinbutton', { name: 'Zoom' });
  act(() => { field.focus(); });
  act(() => { fireEvent.change(field, { target: { value: '12' } }); });
  act(() => { fireEvent.change(field, { target: { value: '10' } }); });
  act(() => { fireEvent.keyDown(field, { key: 'Enter' }); });
  const menu = screen.getByRole('menu');
  act(() => { fireEvent.keyDown(menu, { key: '+' }); });
  expect(set.mock.calls).toEqual([[11]]);
  unmount();
  expect(set.mock.calls).toEqual([[11]]);
});

it('puts a number row\'s value back on Escape, and gives the panel focus with the menu still open', () => {
  const set = vi.fn();
  const close = vi.fn();
  const entries: MenuEntry[] = [{ kind: 'number', key: 'zoom', label: 'Zoom', value: 10, min: 1, max: 20, step: 1, set }];
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'keyboard' }} close={close} />);
  const field = screen.getByRole('spinbutton', { name: 'Zoom' });
  act(() => { field.focus(); });
  act(() => { fireEvent.change(field, { target: { value: '12' } }); });
  act(() => { fireEvent.keyDown(field, { key: 'Escape' }); });
  expect(field).toHaveValue('10');
  expect(set).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(screen.getByRole('menu'));
});
