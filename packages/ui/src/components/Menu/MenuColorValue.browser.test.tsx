import '@weasel-js/theme/tokens.css';
import type { MenuEntry } from '@weasel-js/menu';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { OpenPanels } from '@weasel-js/ui/testing/contextMenu';

// Where the popover lands, and whether a real press inside it reaches the menu's dismiss as inside, need a real
// browser's layout and pointer events.

afterEach(cleanup);

function open() {
  const set = vi.fn();
  const close = vi.fn();
  const entries: MenuEntry[] = [
    { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
    { kind: 'color', key: 'fill', label: 'Fill', value: '#336699', alpha: true, set },
  ];
  render(
    <>
      <button type="button">Outside</button>
      <OpenPanels open={{ seq: 1, entries, client: { x: 20, y: 60 }, source: 'keyboard' }} close={close} />
    </>,
  );
  return { set, close, menu: screen.getByRole('menu'), row: screen.getByRole('menuitem', { name: /^Fill/ }) };
}

it('opens its popover beside the row, and a press inside it leaves the menu open', async () => {
  const { close, menu, row } = open();
  await userEvent.click(row);
  const picker = await screen.findByRole('dialog', { name: 'Fill color' });
  const p = picker.getBoundingClientRect();
  const r = row.getBoundingClientRect();
  expect(p.left).toBeGreaterThanOrEqual(r.right - 1);
  expect(p.width).toBeGreaterThan(0);
  await userEvent.click(screen.getByRole('slider'));
  expect(close).not.toHaveBeenCalled();
  expect(menu.isConnected).toBe(true);
});

it('keeps its picker one width where the screen leaves it less room than it would take', async () => {
  const entries: MenuEntry[] = [{ kind: 'color', key: 'fill', label: 'Fill', value: '#336699', alpha: true, set: () => {} }];
  const widths: number[] = [];
  for (const room of [400, 205]) {
    const { unmount } = render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 60 }, source: 'keyboard' }} close={() => {}} />);
    const menu = screen.getByRole('menu').getBoundingClientRect().width;
    unmount();
    await page.viewport(Math.ceil(menu) + room, 600);
    const { unmount: close } = render(<OpenPanels open={{ seq: 2, entries, client: { x: 0, y: 60 }, source: 'keyboard' }} close={() => {}} />);
    await userEvent.click(screen.getByRole('menuitem', { name: /^Fill/ }));
    widths.push((await screen.findByRole('dialog', { name: 'Fill color' })).getBoundingClientRect().width);
    close();
  }
  expect(widths[1]).toBe(widths[0]);
});

it('closes the menu on a press outside both', async () => {
  const { close, row } = open();
  await userEvent.click(row);
  await screen.findByRole('dialog', { name: 'Fill color' });
  await userEvent.click(screen.getByRole('button', { name: 'Outside' }));
  expect(close).toHaveBeenCalled();
});

it('closes its picker when its row is pressed again with a real pointer', async () => {
  const { row } = open();
  await userEvent.click(row);
  await screen.findByRole('dialog', { name: 'Fill color' });
  expect(row.getAttribute('aria-expanded')).toBe('true');
  await userEvent.click(row);
  await expect.poll(() => screen.queryByRole('dialog', { name: 'Fill color' })).toBeNull();
  expect(row.getAttribute('aria-expanded')).toBe('false');
});

it('opens its picker on the side a submenu opens in a right-to-left menu, whatever the locale', async () => {
  const entries: MenuEntry[] = [{ kind: 'color', key: 'fill', label: 'Fill', value: '#336699', set: () => {} }];
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 500, y: 60 }, source: 'keyboard', dir: 'rtl' }} close={() => {}} />);
  const row = screen.getByRole('menuitem', { name: /^Fill/ });
  await userEvent.click(row);
  const picker = await screen.findByRole('dialog', { name: 'Fill color' });
  expect(picker.getBoundingClientRect().right).toBeLessThanOrEqual(row.getBoundingClientRect().left + 1);
});

it('keeps its picker open while the pointer heads diagonally to it across the row below', async () => {
  const entries: MenuEntry[] = [
    { kind: 'color', key: 'fill', label: 'Fill', value: '#336699', alpha: true, set: () => {} },
    { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
    { kind: 'item', key: 'copy', label: 'Copy', run: () => {} },
  ];
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 20, y: 60 }, source: 'pointer' }} close={() => {}} />);
  const row = screen.getByRole('menuitem', { name: /^Fill/ });
  await userEvent.click(row);
  const picker = await screen.findByRole('dialog', { name: 'Fill color' });
  // Let the picker's place reach the menu.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const r = row.getBoundingClientRect();
  const below = screen.getByRole('menuitem', { name: 'Cut' });
  const b = below.getBoundingClientRect();
  const p = picker.getBoundingClientRect();
  // From near the row's top toward the picker's bottom, which hangs level with the row, through the row below.
  const from = { x: r.right - 60, y: r.top + 2 };
  const x = r.right - 5;
  const y = from.y + ((p.bottom - 3 - from.y) * (x - from.x)) / (p.left - from.x);
  expect(y).toBeGreaterThan(b.top);
  fireEvent.pointerMove(row, { clientX: from.x, clientY: from.y });
  fireEvent.pointerMove(below, { clientX: x, clientY: y });
  expect(row.getAttribute('aria-expanded')).toBe('true');
  fireEvent.pointerMove(picker.querySelector('input, button')!, { clientX: p.left + 10, clientY: p.bottom - 3 });
  await new Promise((done) => setTimeout(done, 400));
  expect(screen.queryByRole('dialog', { name: 'Fill color' })).not.toBeNull();
  expect(row.getAttribute('aria-expanded')).toBe('true');
});
