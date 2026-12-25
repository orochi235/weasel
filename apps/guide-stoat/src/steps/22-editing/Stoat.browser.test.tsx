import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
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
type Mods = { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean };

/** The key that adds a box to the selection: Cmd on Apple platforms, Ctrl elsewhere. Shift selects a range. */
const EXTEND: Mods = /Mac|iPhone|iPad/.test(navigator.platform) ? { metaKey: true } : { ctrlKey: true };

/** Start's fill. */
const START = '#9ecae1';
/** The second added box's fill. */
const BOX_2 = '#fdd0a2';
/** The backdrop behind the boxes. */
const BACKDROP = '#eef2f7';
/** On Start, clear of its label's text. */
const ON_START = { x: 60, y: 110 };
/** Inside Start, near its top-left corner and off the grid's lines. */
const IN_START = { x: 53, y: 50 };
/** Inside the second added box, near its top-left corner, clear of its label: it opens at (180, 180). */
const ON_BOX_2 = { x: 195, y: 205 };
/** Where the second added box's top-left corner lands when it is aligned left to Start, at x = 40. */
const BOX_2_ALIGNED = { x: 50, y: 190 };

/** Stoat at 100%, where a world unit is a CSS pixel, with ways to click the canvas, press keys, and read the
 *  history and the list of boxes. */
async function atHome() {
  // Wide enough for the whole 560 by 320 canvas beside the sidebar, so canvas points are the ones below.
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  const color = (at: At) => colorAt(canvas, at.x, at.y);
  fireEvent.click(button('100%'));
  await expect.poll(() => color(IN_START)).toBe(START);
  /** A click at a CSS-pixel point of the canvas, with the modifiers in `mods` held. */
  const click = (at: At, mods: Mods = {}) => {
    const rect = canvas.getBoundingClientRect();
    for (const type of ['pointerdown', 'pointerup']) {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...mods,
        button: 0, buttons: type === 'pointerdown' ? 1 : 0, clientX: rect.left + at.x, clientY: rect.top + at.y,
      }));
    }
  };
  /** A key pressed and let go: a tap. */
  const tap = (key: string) => {
    const code = `Key${key.toUpperCase()}`;
    for (const type of ['keydown', 'keyup']) {
      window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
    }
  };
  const history = within(view.getByRole('listbox', { name: 'History' }));
  // An open popover hides the rest of the page from role queries, so the rows are read hidden or not.
  const entries = () => history.getAllByRole('option', { hidden: true }).map((option) => option.textContent);
  // Selected rows are counted in the "Boxes" list only.
  const selected = () => within(view.getByRole('listbox', { name: 'Boxes' })).queryAllByRole('option', { selected: true }).length;
  return { view, button, color, click, tap, entries, selected };
}

it('aligns the selection from the Arrange menu, as one entry', async () => {
  const { view, color, click, tap, entries, selected } = await atHome();
  const opening = entries();
  tap('b');
  tap('b');
  await expect.poll(entries).toEqual([...opening, 'Add box', 'Add box']);
  await expect.poll(() => color(ON_BOX_2)).toBe(BOX_2);
  // A press on the canvas makes it the scope the menu's rows run in.
  click(ON_START);
  click(ON_BOX_2, EXTEND);
  await expect.poll(selected).toBe(2);

  // The menu is resolved as it opens: a row for each registered action in the groups its schema names.
  const before = entries();
  // A title of the menu bar is a `menuitem`, and a press opens its menu.
  const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
  fireEvent.pointerDown(bar.getByRole('menuitem', { name: 'Arrange' }));
  const menu = within(await view.findByRole('menu'));
  expect(menu.queryByRole('menuitem', { name: /Bring to Front/ })).not.toBeNull();
  expect(menu.queryByRole('menuitem', { name: /Flip Horizontal/ })).not.toBeNull();
  fireEvent.click(menu.getByRole('menuitem', { name: /Align Left/ }));

  // Start is already leftmost, at x = 40, so only the second box moves.
  await expect.poll(entries).toEqual([...before, 'Align']);
  await expect.poll(() => color(BOX_2_ALIGNED)).toBe(BOX_2);
  expect(color(ON_BOX_2)).not.toBe(BOX_2);
});

it("sets the selected box's fill to None from the style panel, which the inspector follows", async () => {
  const { view, color, click, entries, selected } = await atHome();
  const style = within(view.getByRole('group', { name: 'Style' }));
  const inspector = within(view.getByRole('group', { name: 'Inspector' }));
  /** How many of the inspector's rows are named "Fill", by label or by text. */
  const fillRows = () => inspector.queryAllByLabelText('Fill').length + inspector.queryAllByText('Fill').length;
  expect(style.queryByRole('button', { name: 'Fill' })).toBeNull();

  click(ON_START);
  await expect.poll(selected).toBe(1);
  const fill = await style.findByRole('button', { name: 'Fill' });
  const stroke = style.getByRole('button', { name: 'Stroke' });
  expect(fill.textContent).not.toContain('None');
  await expect.poll(fillRows).toBeGreaterThan(0);

  // Picking a kind is a whole edit: one run of `setFill`, one entry.
  const before = entries();
  fireEvent.click(fill);
  const editor = within(await view.findByRole('dialog', { name: 'Fill editor' }));
  fireEvent.click(editor.getByRole('radio', { name: 'None' }));

  // With no fill, the backdrop shows through Start. Its stroke is untouched.
  await expect.poll(() => color(IN_START)).toBe(BACKDROP);
  await expect.poll(entries).toEqual([...before, 'Set fill']);
  await expect.poll(() => fill.textContent).toContain('None');
  expect(stroke.textContent).not.toContain('None');
  // The inspector's "Fill" row edits a solid color, so it leaves once the fill holds none.
  await expect.poll(fillRows).toBe(0);
});
