import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { Stoat } from './Stoat';

/** Stoat keeps its preferences and its session in the page's `localStorage`, which every test here shares. */
function forgetRecords() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.')) localStorage.removeItem(key);
}
beforeEach(async () => {
  await page.viewport(1200, 900);
  forgetRecords();
});
afterEach(async () => {
  vi.restoreAllMocks();
  cleanup();
  // An unmounting Stoat saves its session at once, so the records are removed after it has.
  await new Promise((done) => setTimeout(done, 50));
  forgetRecords();
});

/** Start's middle, and its connection handle, 20 px off its right edge, at 100%. */
const START = { x: 100, y: 80 };
const HANDLE = { x: 180, y: 80 };

it.each<[string, PointerEventInit]>([
  ['Shift', { shiftKey: true }], ['Alt', { altKey: true }], ['Ctrl', { ctrlKey: true }],
])('takes a %s-click on a connection handle, and links nothing', async (_key, mods) => {
  const warn = vi.spyOn(console, 'warn');
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const click = (at: { x: number; y: number }, chord: PointerEventInit = {}) => {
    const rect = canvas.getBoundingClientRect();
    for (const type of ['pointerdown', 'pointerup']) {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...chord,
        button: 0, buttons: type === 'pointerdown' ? 1 : 0, clientX: rect.left + at.x, clientY: rect.top + at.y,
      }));
    }
  };
  fireEvent.click(view.getByRole('button', { name: '100%' }));
  await new Promise((done) => setTimeout(done, 100));
  click(START);
  const inspector = within(view.getByRole('tabpanel', { name: 'Inspector' }));
  await expect.poll(() => (inspector.queryByLabelText('X') as HTMLInputElement | null)?.value).toBe('40');
  const entries = () => within(view.getByRole('listbox', { name: 'History', hidden: true }))
    .getAllByRole('option', { hidden: true }).map((option) => option.textContent);
  const before = entries();
  click(HANDLE, mods);
  const lastRan = () => view.getByRole('list', { name: /^Dispatches/ }).querySelector('li p')?.textContent ?? '';
  await expect.poll(lastRan).toContain('stoat.connect.grab');
  expect(entries()).toEqual(before);
  expect(warn.mock.calls.flat().filter((text) => String(text).includes('exclusive claim'))).toEqual([]);
});
