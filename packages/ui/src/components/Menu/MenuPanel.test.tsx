import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('scrolls a panel taller than its box to keep the highlighted row in view', () => {
  const entries: MenuEntry[] = ['a', 'b', 'c'].map((key) => ({ kind: 'item', key, label: key, run: () => {} }));
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={() => {}} />);
  const menu = screen.getByRole('menu');
  Object.defineProperty(menu, 'clientHeight', { value: 50 });
  menu.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 50 });
  screen.getAllByRole('menuitem').forEach((row, i) => {
    Object.defineProperty(row, 'offsetHeight', { value: 30 });
    row.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: i * 30 - menu.scrollTop, width: 200, height: 30 });
  });
  for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown']) act(() => { fireEvent.keyDown(menu, { key: k }); });
  expect(menu.scrollTop).toBe(40);
  act(() => { fireEvent.keyDown(menu, { key: 'Home' }); });
  expect(menu.scrollTop).toBe(0);
});

it('places a panel again when it widens, so it stays inside the viewport', () => {
  let resized: (() => void) | null = null;
  vi.stubGlobal('ResizeObserver', class {
    constructor(fn: () => void) { resized = fn; }
    observe() {}
    disconnect() { resized = null; }
  });
  const entries: MenuEntry[] = [{ kind: 'item', key: 'a', label: 'a', run: () => {} }];
  const right = window.innerWidth;
  render(<OpenPanels open={{ seq: 1, entries, client: { x: right - 120, y: 0 }, source: 'pointer' }} close={() => {}} />);
  const menu = screen.getByRole('menu');
  let width = 100;
  Object.defineProperty(menu, 'offsetWidth', { get: () => width });
  width = 200;
  act(() => { resized?.(); });
  expect(parseFloat(menu.style.left) + width).toBeLessThanOrEqual(right);
});

it('places an open submenu again when its parent panel scrolls, so it stays beside its row', () => {
  const entries: MenuEntry[] = [
    { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'item', key: 'a', label: 'A', run: () => {} }] },
  ];
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />);
  const root = screen.getByRole('menu');
  let top = 100;
  screen.getByRole('menuitem', { name: 'More' }).getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: top, width: 100, height: 20 });
  act(() => { fireEvent.keyDown(root, { key: 'ArrowRight' }); });
  const sub = screen.getAllByRole('menu')[1]!;
  expect(sub.style.top).toBe('100px');
  top = 60;
  act(() => { fireEvent.scroll(root); });
  expect(sub.style.top).toBe('60px');
});

it('keeps the browser menu on a row\'s field, for cut, copy, and paste, and blocks it on the rest of the panel', () => {
  const entries: MenuEntry[] = [
    { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
    { kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: () => {} },
    { kind: 'number', key: 'zoom', label: 'Zoom', value: 8, min: 1, max: 20, step: 1, set: () => {} },
  ];
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={() => {}} />);
  expect(fireEvent.contextMenu(screen.getByRole('textbox', { name: 'Name' }))).toBe(true);
  expect(fireEvent.contextMenu(screen.getByRole('spinbutton', { name: 'Zoom' }))).toBe(true);
  expect(fireEvent.contextMenu(screen.getByRole('menuitem', { name: 'Cut' }))).toBe(false);
});

it('closes a submenu once its row scrolls wholly out of the panel it hangs from', () => {
  const entries: MenuEntry[] = [
    { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
    { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'item', key: 'a', label: 'A', run: () => {} }] },
  ];
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />);
  const root = screen.getByRole('menu');
  act(() => { fireEvent.keyDown(root, { key: 'End' }); });
  act(() => { fireEvent.keyDown(root, { key: 'ArrowRight' }); });
  expect(screen.getAllByRole('menu')).toHaveLength(2);
  root.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 100 });
  screen.getByRole('menuitem', { name: 'More' }).getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 130, width: 200, height: 30 });
  act(() => { fireEvent.scroll(root); });
  expect(screen.getAllByRole('menu')).toHaveLength(1);
  expect(root.getAttribute('aria-activedescendant')).toBe(screen.getByRole('menuitem', { name: 'More' }).id);
});
