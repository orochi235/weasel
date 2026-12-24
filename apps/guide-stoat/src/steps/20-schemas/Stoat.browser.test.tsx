import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within, type RenderResult } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

afterEach(cleanup);

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, x: number, y: number): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

type At = { x: number; y: number };

/** Start's fill. */
const START = '#9ecae1';
/** The backdrop behind the boxes. */
const BACKDROP = '#eef2f7';
/** Inside Start's opening place, near its top-left corner. */
const START_CORNER = { x: 60, y: 50 };

/** What `localStorage` holds for a leaf: the value the store wrote, stamped with its schema version. */
function storedAt(path: string): unknown {
  const raw = localStorage.getItem(`stoat.prefs.${path}`);
  return raw === null ? undefined : (JSON.parse(raw) as { value: unknown }).value;
}

/** Ways to read and drive one rendering of Stoat. */
function controls(view: RenderResult) {
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  const prefs = within(view.getByRole('toolbar', { name: 'Preferences' }));
  const rect = canvas.getBoundingClientRect();
  const pointer = (type: string, at: At) => canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
  }));
  /** Presses at `from`, moves in steps to `to`, and lets go. */
  const drag = (from: At, to: At) => {
    pointer('pointerdown', from);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    }
    pointer('pointerup', to);
  };
  const color = (x: number, y: number) => colorAt(canvas, x, y);
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  return { canvas, button, prefs, drag, color, entries };
}

/** Stoat at 100%, where a world unit is a CSS pixel, with its preferences back at their defaults. */
async function atHome() {
  // Wide enough for the canvas at its full 560 by 320 beside the sidebar, so its CSS pixels are the points below.
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const ui = controls(view);
  fireEvent.click(ui.button('Reset preferences'));
  fireEvent.click(ui.button('100%'));
  await expect.poll(() => ui.color(START_CORNER.x, START_CORNER.y)).toBe(START);
  return { view, ...ui };
}

it('reads a spacing typed in an absolute CSS length into the document as one "Grid" entry, and snaps to it', async () => {
  const { view, drag, color, entries } = await atHome();
  const field = view.getByRole('spinbutton', { name: 'Grid' }) as HTMLInputElement;
  expect(field.value).toBe('20px');

  // A quarter inch is 24 pixels, written to the document in one batch.
  const before = entries();
  fireEvent.change(field, { target: { value: '0.25in' } });
  fireEvent.blur(field);
  await expect.poll(() => field.value).toBe('24px');
  expect(entries()).toEqual([...before, 'Grid']);

  // 27 to the right puts Start's drawn left edge at 66, which the grid now pulls to 72, not to 60, where the
  // 20-pixel grid had a line.
  drag({ x: 60, y: 50 }, { x: 87, y: 50 });
  // Poll the pixel the move changes: the one it leaves was already Start's before the canvas repainted.
  await expect.poll(() => color(70, 60)).not.toBe(START);
  expect(color(77, 60)).toBe(START);
});

it('holds a typed major-line count to its range, and reads a record past the range without rewriting it', async () => {
  const { prefs } = await atHome();
  // The label names the number field's group and its input alike.
  const every = prefs.getByLabelText('Major line every', { selector: 'input' }) as HTMLInputElement;
  expect(every.value).toBe('5');

  // The leaf's range is 2 to 10, and the kit's field holds what is typed to it before writing: 1 is written as 2.
  fireEvent.change(every, { target: { value: '1' } });
  fireEvent.blur(every);
  await expect.poll(() => every.value).toBe('2');
  await expect.poll(() => storedAt('grid.accentEvery')).toBe(2);

  // Another tab, running a build whose range is wider, writes 50. The store hears it, every read holds it to 10,
  // and the record stays as that tab wrote it.
  const key = 'stoat.prefs.grid.accentEvery';
  const record = JSON.stringify({ $at: 0, value: 50 });
  localStorage.setItem(key, record);
  window.dispatchEvent(new StorageEvent('storage', { key, newValue: record, storageArea: localStorage }));
  await expect.poll(() => every.value).toBe('10');
  expect(storedAt('grid.accentEvery')).toBe(50);
});

it('turns snapping off, disabling the setting under it, and keeps it off across a reload', async () => {
  const { view, prefs, drag, color } = await atHome();
  const snap = prefs.getByRole('checkbox', { name: 'Snap' }) as HTMLInputElement;
  const toBoxes = prefs.getByRole('checkbox', { name: 'To other boxes' }) as HTMLInputElement;
  expect(toBoxes.disabled).toBe(false);

  fireEvent.click(snap);
  await expect.poll(() => toBoxes.disabled).toBe(true);
  // 17 to the right puts Start's drawn left edge at 56, between the grid's lines at 40 and 60, and it stays there.
  drag({ x: 60, y: 50 }, { x: 77, y: 50 });
  await expect.poll(() => color(53, 60)).toBe(BACKDROP);
  expect(color(62, 60)).toBe(START);

  // The record lands in storage, where a reload reads it, and a second Stoat opens with snapping off.
  await expect.poll(() => storedAt('snap.on')).toBe(false);
  view.unmount();
  const again = controls(render(<Stoat />));
  expect((again.prefs.getByRole('checkbox', { name: 'Snap' }) as HTMLInputElement).checked).toBe(false);
  expect((again.prefs.getByRole('checkbox', { name: 'To other boxes' }) as HTMLInputElement).disabled).toBe(true);
});

it('paints a drawn box in the preferred fill, and Reset puts the fill back', async () => {
  const { prefs, button, drag, color } = await atHome();
  // The label names the field's group and its color input alike.
  const fill = prefs.getByLabelText('New box fill', { selector: 'input' }) as HTMLInputElement;
  expect(fill.value).toBe('#fcbba1');
  // A pick, then the picker closing, which is when the kit's color field writes.
  fireEvent.input(fill, { target: { value: '#c7e9c0' } });
  fireEvent(fill, new Event('change', { bubbles: true }));

  // R is the box tool's key.
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', code: 'KeyR', bubbles: true, cancelable: true }));
  window.dispatchEvent(new KeyboardEvent('keyup', { key: 'r', code: 'KeyR', bubbles: true, cancelable: true }));
  await expect.poll(() => button('Box').getAttribute('aria-current')).toBe('true');
  drag({ x: 300, y: 190 }, { x: 440, y: 280 });
  await expect.poll(() => color(330, 230)).toBe('#c7e9c0');

  fireEvent.click(button('Reset preferences'));
  await expect.poll(() => fill.value).toBe('#fcbba1');
});
