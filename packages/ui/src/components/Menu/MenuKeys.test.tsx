import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TYPEAHEAD_RESET_MS, type MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(cleanup);

it('takes a letter typed with AltGr, which reports Ctrl and Alt, as typeahead', () => {
  const entries: MenuEntry[] = ['Alpha', 'Łódź'].map((label) => ({ kind: 'item', key: label, label, run: () => {} }));
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />);
  const menu = screen.getByRole('menu');
  act(() => { fireEvent.keyDown(menu, { key: 'ł', ctrlKey: true, altKey: true, modifierAltGraph: true }); });
  expect(menu.getAttribute('aria-activedescendant')).toBe(screen.getByRole('menuitem', { name: 'Łódź' }).id);
});

it('leaves an Enter an input method owns to it, running nothing and focusing no field', () => {
  const ran: string[] = [];
  const entries: MenuEntry[] = [
    { kind: 'item', key: 'cut', label: 'Cut', run: () => { ran.push('cut'); } },
    { kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: () => {} },
  ];
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />);
  const menu = screen.getByRole('menu');
  act(() => { fireEvent.keyDown(menu, { key: 'Enter', keyCode: 229 }); });
  act(() => { fireEvent.keyDown(menu, { key: 'Enter', isComposing: true }); });
  expect(ran).toEqual([]);
  act(() => { fireEvent.keyDown(menu, { key: 'ArrowDown' }); });
  act(() => { fireEvent.keyDown(menu, { key: 'Enter', keyCode: 229 }); });
  expect(document.activeElement).toBe(menu);
});

it('takes Space as part of a typeahead search under way on a value row, and opens its field once the search has lapsed', () => {
  vi.useFakeTimers();
  try {
    const entries: MenuEntry[] = [
      { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
      { kind: 'text', key: 'name', label: 'Layer Name', value: 'Layer 1', set: () => {} },
    ];
    render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />);
    const menu = screen.getByRole('menu');
    for (const k of 'layer ') act(() => { fireEvent.keyDown(menu, { key: k }); });
    expect(menu.getAttribute('aria-activedescendant')).toBe(screen.getByRole('menuitem', { name: /Layer Name/ }).id);
    expect(document.activeElement).toBe(menu);
    act(() => { vi.advanceTimersByTime(TYPEAHEAD_RESET_MS + 1); });
    act(() => { fireEvent.keyDown(menu, { key: ' ' }); });
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Layer Name' }));
  } finally {
    vi.useRealTimers();
  }
});

it('runs nothing on a held Enter\'s auto-repeat, and still steps on a held arrow', () => {
  const ran: string[] = [];
  const entries: MenuEntry[] = ['Cut', 'Copy', 'Paste'].map((label) => ({ kind: 'item', key: label, label, run: () => { ran.push(label); } }));
  const close = vi.fn();
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'keyboard' }} close={close} />);
  const menu = screen.getByRole('menu');
  act(() => { fireEvent.keyDown(menu, { key: 'Enter', repeat: true }); });
  act(() => { fireEvent.keyDown(menu, { key: ' ', repeat: true }); });
  expect(ran).toEqual([]);
  expect(close).not.toHaveBeenCalled();
  const before = menu.getAttribute('aria-activedescendant');
  act(() => { fireEvent.keyDown(menu, { key: 'ArrowDown', repeat: true }); });
  expect(menu.getAttribute('aria-activedescendant')).not.toBe(before);
});
