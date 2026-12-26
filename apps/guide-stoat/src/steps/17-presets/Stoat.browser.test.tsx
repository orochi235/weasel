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
/** A drawn box's fill. */
const DRAWN = '#fcbba1';
/** Inside Start's opening place, near its top-left corner. */
const START_CORNER = { x: 60, y: 50 };
/** A marquee from empty page below the backdrop, up and left into Start's lower-right corner, clear of the group. */
const MARQUEE_FROM = { x: 180, y: 180 };
const MARQUEE_TO = { x: 100, y: 100 };
/** Where the test draws a box: on the page, below the group and clear of every other box. */
const DRAW_FROM = { x: 300, y: 190 };
const DRAW_TO = { x: 440, y: 280 };
/** Inside the drawn box, near its top-left corner, clear of its label. */
const ON_DRAWN = { x: 315, y: 205 };

/** Stoat at 100%, where a world unit is a CSS pixel, with ways to drag and turn the wheel on the canvas, press
 *  keys, and read the palette, the history, and the selection. */
async function atHome() {
  // Wide enough for the canvas at its full 560 by 320 beside the sidebar, so its CSS pixels are the points below.
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  fireEvent.click(button('100%'));
  await expect.poll(() => colorAt(canvas, START_CORNER.x, START_CORNER.y)).toBe(START);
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
  /** One turn of the wheel over `at`, in pixels. */
  const wheel = (at: At, deltaX: number, deltaY: number) => canvas.dispatchEvent(new WheelEvent('wheel', {
    bubbles: true, cancelable: true, deltaX, deltaY, clientX: rect.left + at.x, clientY: rect.top + at.y,
  }));
  /** A key event sent to `window`, where every dispatcher listens. */
  const keyEvent = (type: 'keydown' | 'keyup', key: string, code: string) => {
    window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
  };
  /** Whether the palette marks a tool as the one in use: the kit's palette sets `aria-current` on its button. */
  const current = (name: string) => button(name).getAttribute('aria-current') === 'true';
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  const boxes = () => within(view.getByRole('listbox', { name: 'Boxes' }));
  const rowSelected = (name: string) => boxes().getByRole('option', { name }).getAttribute('aria-selected');
  const color = (at: At) => colorAt(canvas, at.x, at.y);
  return { button, drag, wheel, keyEvent, current, entries, boxes, rowSelected, color };
}

it('marquees and pans with what presets.draw turns on', async () => {
  const { drag, wheel, entries, rowSelected, color } = await atHome();
  // A drag on empty page under the kit's select tool draws a marquee, which selects what it meets.
  drag(MARQUEE_FROM, MARQUEE_TO);
  await expect.poll(() => rowSelected('Start')).toBe('true');
  expect(rowSelected('Group (Work, Done)')).toBe('false');

  // The wheel pans only because the `view` preset is on. The view moves 100 pixels right, and the document does not change.
  const before = entries();
  wheel({ x: 300, y: 200 }, -100, 0);
  await expect.poll(() => color({ x: START_CORNER.x + 100, y: START_CORNER.y })).toBe(START);
  expect(entries()).toEqual(before);
});

it('mounts the box tool, its painters, and its insert dep from Boxes\' own preset', async () => {
  const { button, drag, keyEvent, current, entries, boxes, color } = await atHome();
  // The palette lists the kit's lasso beside Stoat's tools: `presets.draw` mounts it with the select tool.
  expect(button('Lasso')).toBeTruthy();
  keyEvent('keydown', 'r', 'KeyR');
  keyEvent('keyup', 'r', 'KeyR');
  await expect.poll(() => current('Box')).toBe(true);

  const before = entries();
  drag(DRAW_FROM, DRAW_TO);
  await expect.poll(entries).toEqual([...before, 'Draw box']);
  await expect.poll(() => color(ON_DRAWN)).toBe(DRAWN);
  expect(boxes().getByRole('option', { name: 'Drawn' })).toBeTruthy();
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

it.each([700, 420])('keeps the dispatch log and the panels in reach in a short frame %ipx wide', async (width) => {
  await page.viewport(width, 300);
  const view = render(<div style={{ width, height: 300 }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const stage = view.container.querySelector<HTMLElement>('.stoat-stage')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  expect(stage.clientHeight).toBe(320);
  await expect.poll(() => log.clientHeight).toBeGreaterThanOrEqual(96);
  app.scrollTop = app.scrollHeight;
  const bottom = app.getBoundingClientRect().bottom;
  expect(panels.getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom);
  expect(log.getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom);
});
