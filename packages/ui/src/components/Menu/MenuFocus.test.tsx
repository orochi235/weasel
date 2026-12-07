import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SUBMENU_OPEN_MS, type MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const entries: MenuEntry[] = [
  { kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: () => {} },
  { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'item', key: 'a', label: 'A', run: () => {} }] },
];

function hoverOpen() {
  fireEvent.pointerMove(screen.getByRole('menuitem', { name: 'More' }), { clientX: 5, clientY: 5 });
  act(() => { vi.advanceTimersByTime(SUBMENU_OPEN_MS); });
  expect(screen.getAllByRole('menu')).toHaveLength(2);
}

it('leaves focus in a field being edited when a hover opens a submenu', () => {
  vi.useFakeTimers();
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={() => {}} />);
  const field = screen.getByRole('textbox', { name: 'Name' });
  act(() => { field.focus(); });
  hoverOpen();
  expect(document.activeElement).toBe(field);
});

it('moves focus to a submenu a hover opens while a panel has focus', () => {
  vi.useFakeTimers();
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={() => {}} />);
  hoverOpen();
  expect(document.activeElement).toBe(screen.getAllByRole('menu')[1]);
});

it('opens no submenu once the pointer has moved from its row onto a separator or the panel\'s padding', () => {
  vi.useFakeTimers();
  const withRule: MenuEntry[] = [...entries, { kind: 'separator', key: 'rule' }, { kind: 'item', key: 'b', label: 'B', run: () => {} }];
  render(<OpenPanels open={{ seq: 1, entries: withRule, client: { x: 0, y: 0 }, source: 'pointer' }} close={() => {}} />);
  const more = screen.getByRole('menuitem', { name: 'More' });
  for (const off of [screen.getByRole('separator'), screen.getByRole('menu')]) {
    fireEvent.pointerMove(more, { clientX: 5, clientY: 5 });
    fireEvent.pointerMove(off, { clientX: 5, clientY: 30 });
    act(() => { vi.advanceTimersByTime(SUBMENU_OPEN_MS); });
    expect(screen.getAllByRole('menu')).toHaveLength(1);
  }
});

it('gives focus to the root panel when hovering another row closes the submenu whose field has it', () => {
  vi.useFakeTimers();
  const nested: MenuEntry[] = [
    { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
    { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: () => {} }] },
  ];
  render(<OpenPanels open={{ seq: 1, entries: nested, client: { x: 0, y: 0 }, source: 'pointer' }} close={() => {}} />);
  hoverOpen();
  act(() => { screen.getByRole('textbox', { name: 'Name' }).focus(); });
  act(() => { fireEvent.pointerMove(screen.getByRole('menuitem', { name: 'Cut' }), { clientX: 5, clientY: 1 }); });
  expect(screen.getAllByRole('menu')).toHaveLength(1);
  expect(document.activeElement).toBe(screen.getByRole('menu'));
});
