import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KitSettingsProvider } from '@weasel-js/react';
import { SUBMENU_OPEN_MS, type MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const panels = (entries: MenuEntry[], source: 'pointer' | 'keyboard' = 'pointer') => render(
  <KitSettingsProvider value={{ typing: { settleWhenIdle: false } }}>
    <OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source }} close={() => {}} />
  </KitSettingsProvider>,
);
const type = (el: HTMLElement, value: string) => {
  act(() => { el.focus(); });
  act(() => { fireEvent.change(el, { target: { value } }); });
};

it('commits a submenu field\'s typed text when hovering another root row closes the submenu', () => {
  vi.useFakeTimers();
  const setText = vi.fn();
  const setNumber = vi.fn();
  panels([
    { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
    { kind: 'submenu', key: 'more', label: 'More', entries: [
      { kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: setText },
      { kind: 'number', key: 'zoom', label: 'Zoom', value: 8, min: 1, max: 20, step: 1, set: setNumber },
    ] },
  ]);
  const openMore = () => {
    fireEvent.pointerMove(screen.getByRole('menuitem', { name: 'More' }), { clientX: 5, clientY: 5 });
    act(() => { vi.advanceTimersByTime(SUBMENU_OPEN_MS); });
  };
  const leave = () => act(() => { fireEvent.pointerMove(screen.getByRole('menuitem', { name: 'Cut' }), { clientX: 5, clientY: 1 }); });
  openMore();
  type(screen.getByRole('textbox', { name: 'Name' }), 'Layer 2');
  leave();
  expect(setText).toHaveBeenCalledExactlyOnceWith('Layer 2');
  openMore();
  type(screen.getByRole('spinbutton', { name: 'Zoom' }), '12');
  leave();
  expect(setNumber).toHaveBeenCalledExactlyOnceWith(12);
});

it('settles a number row\'s text as blur would when the menu closes: emptied text keeps the value, an offset applies', () => {
  const set = vi.fn();
  const zoom: MenuEntry = { kind: 'number', key: 'zoom', label: 'Zoom', value: 8, min: 1, max: 20, step: 1, set };
  const emptied = panels([zoom]);
  type(screen.getByRole('spinbutton', { name: 'Zoom' }), '12');
  act(() => { fireEvent.change(screen.getByRole('spinbutton', { name: 'Zoom' }), { target: { value: '' } }); });
  emptied.unmount();
  expect(set).not.toHaveBeenCalled();
  const offset = panels([zoom]);
  type(screen.getByRole('spinbutton', { name: 'Zoom' }), '+=2');
  offset.unmount();
  expect(set).toHaveBeenCalledExactlyOnceWith(10);
});

it('commits a field\'s typed text before running an item chosen without moving focus', () => {
  const calls: string[] = [];
  panels([
    { kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: (v) => { calls.push(`set ${v}`); } },
    { kind: 'item', key: 'go', label: 'Go', run: () => { calls.push('go'); } },
  ]);
  type(screen.getByRole('textbox', { name: 'Name' }), 'Layer 2');
  act(() => { fireEvent.click(screen.getByRole('menuitem', { name: 'Go' })); });
  expect(calls).toEqual(['set Layer 2', 'go']);
});

it('commits a field\'s typed text and closes the menu on Tab or Shift+Tab, as Tab on the panel closes it', () => {
  for (const shiftKey of [false, true]) {
    const set = vi.fn();
    const close = vi.fn();
    const { unmount } = render(
      <OpenPanels
        open={{ seq: 1, entries: [{ kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set }], client: { x: 0, y: 0 }, source: 'pointer' }}
        close={close}
      />,
    );
    type(screen.getByRole('textbox', { name: 'Name' }), 'Layer 2');
    const tab = fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'Tab', shiftKey });
    expect(tab).toBe(false);
    expect(set).toHaveBeenCalledExactlyOnceWith('Layer 2');
    expect(close).toHaveBeenCalled();
    unmount();
  }
});
