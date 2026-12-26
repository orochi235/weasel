import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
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

/** Stoat at 100%, where a world unit is a CSS pixel. */
async function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  fireEvent.click(view.getByRole('button', { name: '100%' }));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#9ecae1');
  const history = () => view.getByRole('status', { name: 'Undo entries' }).textContent;
  return { ...view, canvas, history };
}

it('adds a box and its label as one entry, and deletes them with one op', async () => {
  const { canvas, getByRole, history } = await atHome();
  // The first free slot, inside its top-left corner: the bare page.
  await expect.poll(() => colorAt(canvas, 55, 195)).toBe('#ffffff');
  expect(history()).toBe('Undo entries: 0, latest: none');

  fireEvent.click(getByRole('button', { name: 'Add box' }));
  await expect.poll(() => colorAt(canvas, 55, 195)).toBe('#dadaeb');
  expect(history()).toBe('Undo entries: 1, latest: Add box');

  fireEvent.click(getByRole('button', { name: 'Delete box' }));
  await expect.poll(() => colorAt(canvas, 55, 195)).toBe('#ffffff');
  expect(history()).toBe('Undo entries: 2, latest: Delete box');
});

it('hands each fill to the next box in one entry', async () => {
  const { canvas, getByRole, history } = await atHome();
  // Inside the Work box's top-left corner.
  await expect.poll(() => colorAt(canvas, 235, 55)).toBe('#a1d99b');

  fireEvent.click(getByRole('button', { name: 'Recolor' }));
  // Work takes Start's fill, and Start takes Done's gradient.
  await expect.poll(() => colorAt(canvas, 235, 55)).toBe('#9ecae1');
  expect(colorAt(canvas, 60, 50)).not.toBe('#9ecae1');
  expect(history()).toBe('Undo entries: 1, latest: Recolor');
});

it('moves the seam with a drag until the sidebar meets the edge of the frame', async () => {
  await page.viewport(1000, 700);
  const view = render(<div style={{ width: 832, height: 600 }}><Stoat /></div>);
  const body = view.container.querySelector('.stoat-body')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  const seam = view.getByRole('separator', { name: 'Resize panels' });
  const left = () => seam.getBoundingClientRect().left;
  const overhang = () => panels.getBoundingClientRect().right - body.getBoundingClientRect().right;
  fireEvent.keyDown(seam, { key: 'Home' });
  await expect.poll(() => panels.getBoundingClientRect().width).toBe(200);

  const from = left();
  fireEvent.pointerDown(seam, { clientX: from, clientY: 300, pointerId: 1, button: 0 });
  fireEvent.pointerMove(seam, { clientX: from - 20, clientY: 300, pointerId: 1 });
  await expect.poll(left).toBeCloseTo(from - 20, 0);
  fireEvent.pointerUp(seam, { clientX: from - 20, clientY: 300, pointerId: 1 });

  fireEvent.keyDown(seam, { key: 'End' });
  await expect.poll(left).toBeCloseTo(body.getBoundingClientRect().left + 560, 0);
  expect(overhang()).toBeLessThanOrEqual(0);
});

it('keeps the sidebar as tall as the canvas in a short frame', async () => {
  await page.viewport(1000, 700);
  const view = render(<div style={{ width: 832, height: 200, overflow: 'auto' }}><Stoat /></div>);
  expect(view.getByRole('complementary', { name: 'Panels' }).getBoundingClientRect().height).toBe(320);
});

it.each([700, 600])('puts the panels under the canvas in a %ipx frame, and keeps them inside it', async (width) => {
  await page.viewport(width, 700);
  const view = render(<div style={{ width, height: 600 }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const body = view.container.querySelector<HTMLElement>('.stoat-body')!;
  const canvas = view.container.querySelector('canvas')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  await expect.poll(() => body.hasAttribute('data-stacked')).toBe(true);
  expect(view.queryByRole('separator', { name: 'Resize panels' })).toBeNull();
  expect(canvas.getBoundingClientRect().width).toBe(560);
  expect(panels.getBoundingClientRect().top).toBeGreaterThanOrEqual(canvas.getBoundingClientRect().bottom);
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});
