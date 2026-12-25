import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { pref } from '@weasel-js/prefs';
import type { MenuEntry } from '@weasel-js/menu';
import type { MenuHost } from '@weasel-js/routing';
import { ActionsProvider, useAction, useMenuHost, useMenus } from '@weasel-js/routing/react';
import { ContextMenuHost, OpenPanels } from './ContextMenuHost';

afterEach(cleanup);

const item = (key: string): MenuEntry => ({ kind: 'item', key, label: key, run: () => {} });
const sub = (key: string, entries: MenuEntry[]): MenuEntry => ({ kind: 'submenu', key, label: key, entries });
const opened = (entries: MenuEntry[], seq = 1) => ({ seq, entries, client: { x: 0, y: 0 }, source: 'keyboard' as const });
const active = (menu: HTMLElement) => menu.getAttribute('aria-activedescendant');

it('a redraw of the same menu keeps the highlight and an open submenu', () => {
  const close = vi.fn();
  const { rerender } = render(<OpenPanels open={opened([item('a'), sub('more', [item('x'), item('y')])])} close={close} />);
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'End' });
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
  const submenu = screen.getAllByRole('menu')[1]!;
  fireEvent.keyDown(submenu, { key: 'End' });
  rerender(<OpenPanels open={opened([item('new'), item('a'), sub('more', [item('x'), item('y'), item('z')])])} close={close} />);
  const menus = screen.getAllByRole('menu');
  expect(menus).toHaveLength(2);
  expect(menus[1]).toBe(submenu);
  expect(active(menus[0]!)).toBe(screen.getByRole('menuitem', { name: 'more' }).id);
  expect(active(menus[1]!)).toBe(screen.getByRole('menuitem', { name: 'y' }).id);
  expect(screen.getByRole('menuitem', { name: 'z' })).toBeTruthy();
  expect(close).not.toHaveBeenCalled();
});

it('a redraw that drops the highlighted submenu row falls back to its parent', () => {
  const { rerender } = render(<OpenPanels open={opened([item('a'), sub('more', [item('x'), item('y')])])} close={() => {}} />);
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'End' });
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
  fireEvent.keyDown(screen.getAllByRole('menu')[1]!, { key: 'End' });
  rerender(<OpenPanels open={opened([item('a'), sub('more', [item('x')])])} close={() => {}} />);
  const menus = screen.getAllByRole('menu');
  expect(menus).toHaveLength(1);
  expect(active(menus[0]!)).toBe(screen.getByRole('menuitem', { name: 'more' }).id);
});

it('a redraw does not commit a half-typed field; closing does, once', () => {
  const set = vi.fn();
  const text = (value: string): MenuEntry => ({ kind: 'text', key: 'name', label: 'Name', value, set });
  const { rerender, unmount } = render(<OpenPanels open={opened([text('Layer')])} close={() => {}} />);
  const field = screen.getByRole('textbox', { name: 'Name' });
  act(() => { field.focus(); });
  act(() => { fireEvent.change(field, { target: { value: 'Lay' } }); });
  rerender(<OpenPanels open={opened([text('Layer'), item('b')])} close={() => {}} />);
  expect(set).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox', { name: 'Name' })).toBe(field);
  expect((field as HTMLInputElement).value).toBe('Lay');
  unmount();
  expect(set.mock.calls).toEqual([['Lay']]);
});

it('the host redrawing its open menu when a def of its id comes keeps the highlight', () => {
  let host: MenuHost | null = null;
  const MENU = [{ id: 'm', menu: pref.group('', { cut: pref.action('cut'), copy: pref.action('copy') }) }];
  function Setup() {
    useAction({ id: 'cut', label: 'Cut', invoker: { timing: 'immediate' as const, run: () => {} } });
    useAction({ id: 'copy', label: 'Copy', invoker: { timing: 'immediate' as const, run: () => {} } });
    useAction({ id: 'paste', label: 'Paste', invoker: { timing: 'immediate' as const, run: () => {} } });
    useMenus(MENU);
    host = useMenuHost();
    return <ContextMenuHost />;
  }
  render(<ActionsProvider><Setup /></ActionsProvider>);
  act(() => { host!.open({ menu: 'm', client: { x: 0, y: 0 }, source: 'keyboard' }); });
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
  const copy = screen.getByRole('menuitem', { name: 'Copy' }).id;
  expect(active(screen.getByRole('menu'))).toBe(copy);
  act(() => { host!.define({ id: 'm', menu: pref.group('', { paste: pref.action('paste') }) }); });
  expect(screen.getByRole('menuitem', { name: 'Paste' })).toBeTruthy();
  expect(active(screen.getByRole('menu'))).toBe(screen.getByRole('menuitem', { name: 'Copy' }).id);
});

it('recovers panel focus when a redraw removes the focused field', () => {
  const close = vi.fn();
  const text: MenuEntry = { kind: 'text', key: 'name', label: 'Name', value: 'Layer', set: vi.fn() };
  const { rerender } = render(<OpenPanels open={opened([text, item('keep')])} close={close} />);
  act(() => { screen.getByRole('textbox', { name: 'Name' }).focus(); });
  rerender(<OpenPanels open={opened([item('keep')])} close={close} />);
  expect(document.activeElement).toBe(screen.getByRole('menu'));
});

it('a redraw that disables the text row being edited ends the edit with no write, and gives the panel the keyboard', () => {
  const set = vi.fn();
  const name = (disabled: boolean): MenuEntry => ({ kind: 'text', key: 'name', label: 'Name', value: 'x', set, disabled });
  const entries = (disabled: boolean) => [name(disabled), item('a'), item('b')];
  const { rerender, unmount } = render(<OpenPanels open={opened(entries(false))} close={() => {}} />);
  const menu = screen.getByRole('menu');
  act(() => { fireEvent.keyDown(menu, { key: 'Enter' }); });
  const field = screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
  expect(document.activeElement).toBe(field);
  fireEvent.change(field, { target: { value: 'abc' } });
  expect(field.value).toBe('abc');
  rerender(<OpenPanels open={opened(entries(true))} close={() => {}} />);
  expect(field.value).toBe('x');
  expect(document.activeElement).toBe(menu);
  const before = active(menu);
  act(() => { fireEvent.keyDown(menu, { key: 'ArrowDown' }); });
  expect(active(menu)).not.toBe(before);
  rerender(<OpenPanels open={opened(entries(false))} close={() => {}} />);
  expect(field.value).toBe('x');
  unmount();
  expect(set).not.toHaveBeenCalled();
});
