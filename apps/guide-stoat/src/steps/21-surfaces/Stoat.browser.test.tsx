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
  // Selected rows and named rows are looked up in the "Boxes" list only.
  const list = within(view.getByRole('listbox', { name: 'Boxes' }));
  return { canvas, button, drag, color, entries, list };
}

/** Stoat at 100%, where a world unit is a CSS pixel. */
async function atHome() {
  // Wide enough for the canvas at its full 560 by 320 beside the sidebar, so its CSS pixels are the points below.
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const ui = controls(view);
  fireEvent.click(ui.button('100%'));
  await expect.poll(() => ui.color(START_CORNER.x, START_CORNER.y)).toBe(START);
  return { view, ...ui };
}

it('edits the selected box in the inspector, as one entry per committed field', async () => {
  const { view, list, color, entries } = await atHome();
  const inspector = within(view.getByRole('group', { name: 'Inspector' }));
  expect(inspector.queryByLabelText('X')).toBeNull();

  fireEvent.click(list.getByRole('option', { name: 'Start' }));
  const x = await inspector.findByLabelText('X') as HTMLInputElement;
  expect(x.value).toBe('40');

  // A typed field writes once, when it is left: one batch, named for the leaf.
  const before = entries();
  fireEvent.change(x, { target: { value: '100' } });
  fireEvent.blur(x);
  // Poll a pixel the move changes, off the grid's lines: inside Start's old place, the backdrop once the canvas
  // repaints. Start now runs from 100 to 220.
  await expect.poll(() => color(53, 50)).toBe(BACKDROP);
  expect(color(130, 50)).toBe(START);
  expect(entries()).toEqual([...before, 'Edit X']);
});

it("draws a box with the box tool's options, and reruns the draw from the last-operation panel as one entry", async () => {
  const { view, list, button, drag, entries } = await atHome();
  // R is the box tool's key. The options bar follows the active tool.
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', code: 'KeyR', bubbles: true, cancelable: true }));
  window.dispatchEvent(new KeyboardEvent('keyup', { key: 'r', code: 'KeyR', bubbles: true, cancelable: true }));
  await expect.poll(() => button('Box').getAttribute('aria-current')).toBe('true');
  const options = within(await view.findByRole('toolbar', { name: 'Box' }));
  const option = options.getByRole('textbox', { name: 'Label' }) as HTMLInputElement;
  expect(option.value).toBe('Drawn');
  fireEvent.change(option, { target: { value: 'Plan' } });
  fireEvent.blur(option);
  await expect.poll(() => option.value).toBe('Plan');

  const before = entries();
  drag({ x: 300, y: 190 }, { x: 440, y: 280 });
  await expect.poll(() => list.queryByRole('option', { name: 'Plan' })).not.toBeNull();
  expect(entries()).toEqual([...before, 'Draw box']);

  // The panel holds the options the draw ran with. A change undoes the draw and runs it again with the new value.
  const panel = within(await view.findByRole('region', { name: 'Draw box' }));
  const label = panel.getByRole('textbox', { name: 'Label' }) as HTMLInputElement;
  expect(label.value).toBe('Plan');
  fireEvent.change(label, { target: { value: 'Ship' } });
  fireEvent.blur(label);
  await expect.poll(() => list.queryByRole('option', { name: 'Ship' })).not.toBeNull();
  expect(list.queryByRole('option', { name: 'Plan' })).toBeNull();
  expect(entries()).toEqual([...before, 'Draw box']);
  // The change is kept as the tool's option, so the next box takes it too.
  await expect.poll(() => option.value).toBe('Ship');
});

it('draws the preferences as a dialog from the schema, writing each change to the store', async () => {
  const { view, button } = await atHome();
  const stage = view.container.querySelector('.stoat-stage')!;
  fireEvent.click(button('Preferences'));
  const dialog = within(await view.findByRole('dialog', { name: 'Preferences' }));
  // Every test shares the page's `localStorage`, so this one starts from the schema's defaults.
  fireEvent.click(dialog.getByRole('button', { name: 'Reset preferences' }));

  // The group's condition, drawn by the form: "Snap" off disables the setting under it.
  const snap = dialog.getByRole('checkbox', { name: 'Snap' }) as HTMLInputElement;
  const toBoxes = dialog.getByRole('checkbox', { name: 'To other boxes' }) as HTMLInputElement;
  expect(toBoxes.disabled).toBe(false);
  fireEvent.click(snap);
  await expect.poll(() => toBoxes.disabled).toBe(true);
  await expect.poll(() => storedAt('snap.on')).toBe(false);

  // The rulers' own group, mounted in Stoat's schema: ticking it puts the rulers on the canvas.
  expect(stage.querySelector('[data-unit]')).toBeNull();
  fireEvent.click(dialog.getByRole('checkbox', { name: 'Show rulers' }));
  await expect.poll(() => stage.querySelector('[data-unit]')).not.toBeNull();

  fireEvent.click(dialog.getByRole('button', { name: 'Reset preferences' }));
  await expect.poll(() => snap.checked).toBe(true);
  await expect.poll(() => stage.querySelector('[data-unit]')).toBeNull();
  fireEvent.click(dialog.getByRole('button', { name: 'Close dialog' }));
  await expect.poll(() => view.queryByRole('dialog')).toBeNull();
});
