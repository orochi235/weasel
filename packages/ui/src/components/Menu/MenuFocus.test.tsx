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
