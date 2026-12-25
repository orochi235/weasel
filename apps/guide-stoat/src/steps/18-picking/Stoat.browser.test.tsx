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

/** Start's fill. */
const START = '#9ecae1';
/** The connection handle's fill. */
const HANDLE = '#08519c';
/** A link's line. */
const LINK = '#525252';
/** Inside Start's opening place, near its top-left corner. */
const START_CORNER = { x: 60, y: 50 };
/** Start's handle: 20 pixels off the middle of its right edge, which is at (160, 80). */
const ON_HANDLE = { x: 180, y: 80 };
/** Work's center: its group's corner at (210, 30), plus its own corner at (10, 10) and half its size. */
const WORK_CENTER = { x: 280, y: 80 };
/** On the link from Start's center to Work's, in the gap between them and clear of the handle. */
const ON_LINK = { x: 200, y: 80 };

/** Stoat at 100%, where a world unit is a CSS pixel, with ways to hover and drag on the canvas, press keys, and
 *  read the palette, the history, the canvas's cursor, and its pixels. */
async function atHome() {
  // Wide enough for the canvas at its full 560 by 320 beside the sidebar, so its CSS pixels are the points below.
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  fireEvent.click(button('100%'));
  await expect.poll(() => colorAt(canvas, START_CORNER.x, START_CORNER.y)).toBe(START);
  const rect = canvas.getBoundingClientRect();
  const pointer = (type: string, at: At, buttons = type === 'pointerup' ? 0 : 1, shiftKey = false) => canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons, shiftKey, clientX: rect.left + at.x, clientY: rect.top + at.y,
  }));
  /** Rests the pointer at `at` with no button held. */
  const hover = (at: At) => pointer('pointermove', at, 0);
  /** Presses at `from`, moves in steps to `to`, and lets go. */
  const drag = (from: At, to: At, shiftKey = false) => {
    pointer('pointerdown', from, 1, shiftKey);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 }, 1, shiftKey);
    }
    pointer('pointerup', to, 0, shiftKey);
  };
  /** A key event sent to `window`, where every dispatcher listens. */
  const keyEvent = (type: 'keydown' | 'keyup', key: string, code: string) => {
    window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
  };
  /** Whether the palette marks a tool as the one in use: the kit's palette sets `aria-current` on its button. */
  const current = (name: string) => button(name).getAttribute('aria-current') === 'true';
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  /** Selects Start from the list, then waits for the canvas to paint its handle, a frame after the selection. */
  const selectStart = async () => {
    fireEvent.click(within(view.getByRole('listbox', { name: 'Boxes' })).getByRole('option', { name: 'Start' }));
    await expect.poll(() => colorAt(canvas, ON_HANDLE.x, ON_HANDLE.y)).toBe(HANDLE);
  };
  const color = (at: At) => colorAt(canvas, at.x, at.y);
  return { canvas, hover, drag, keyEvent, current, entries, selectStart, color };
}

it('draws a handle on the selected box, with a cursor of its own', async () => {
  const { canvas, hover, selectStart } = await atHome();
  await selectStart();
  // The handle's cursor is an authored glyph, baked to an image, with the CSS crosshair as its fallback.
  hover(ON_HANDLE);
  await expect.poll(() => canvas.style.cursor).toContain('url(');
  expect(canvas.style.cursor).toContain('crosshair');
});

it.each([false, true])('connects under the box tool with Shift held: %s', async (shiftKey) => {
  const { drag, keyEvent, current, entries, selectStart, color } = await atHome();
  await selectStart();
  keyEvent('keydown', 'r', 'KeyR');
  keyEvent('keyup', 'r', 'KeyR');
  await expect.poll(() => current('Box')).toBe(true);

  // The handle claims the press, so the box tool's drag never sees it.
  const before = entries();
  drag(ON_HANDLE, WORK_CENTER, shiftKey);
  await expect.poll(entries).toEqual([...before, 'Connect']);
  await expect.poll(() => color(ON_LINK)).toBe(LINK);
});

/** Stoat in a frame `width` wide, its seam sent to one end by `key`, once the canvas has the size its stage gives it. */
async function inFrame(width: number, key: 'Home' | 'End') {
  await page.viewport(width, 800);
  const view = render(<div style={{ width, height: 800 }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const stage = view.container.querySelector<HTMLElement>('.stoat-stage')!;
  const canvas = stage.querySelector('canvas')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  fireEvent.keyDown(view.getByRole('separator', { name: 'Resize panels' }), { key });
  await expect.poll(() => canvas.getBoundingClientRect().width).toBe(stage.clientWidth);
  // The canvas learns its new size from a resize observer, a frame after layout; Fit page fits the size it knows.
  await expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  return { view, app, canvas, panels };
}

it.each([832, 420])('keeps the widest sidebar inside a %ipx frame, and fits the whole page beside it', async (width) => {
  const { view, app, canvas, panels } = await inFrame(width, 'End');
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);

  // Just inside each of the page's corners the canvas shows the page, and in its margin it shows nothing.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 32) / 600, (h - 32) / 300);
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => ({ x: w / 2 + x * (300 * scale - 4), y: h / 2 + y * (150 * scale - 4) })));
  const onPage = () => corners.map(({ x, y }) => colorAt(canvas, x, y) !== colorAt(canvas, 4, h / 2));
  await expect.poll(onPage).toEqual([true, true, true, true]);
});

it('keeps the whole overview in the sidebar at its narrowest', async () => {
  const { panels } = await inFrame(832, 'Home');
  expect(panels.clientWidth).toBeGreaterThanOrEqual(240);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});
