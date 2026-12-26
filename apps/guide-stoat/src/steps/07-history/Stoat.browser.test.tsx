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

/** Stoat at 100%, where a world unit is a CSS pixel. */
async function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  fireEvent.click(view.getByRole('button', { name: '100%' }));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#9ecae1');
  const list = view.getByRole('listbox', { name: 'History' });
  const history = () => within(list).getAllByRole('option').map((row) => row.textContent);
  const entry = (label: string) => within(list).getByRole('option', { name: label });
  /** One drag of the color slider: a press on its thumb, a move to each value in turn, and a release. */
  const drag = (...values: number[]) => {
    const thumb = view.getByRole('slider', { name: "Start's color" });
    const track = thumb.parentElement!.getBoundingClientRect();
    const from = thumb.getBoundingClientRect();
    const y = track.top + track.height / 2;
    // A value's place along the track, give or take the half thumb the track keeps at each end.
    const x = (value: number) => track.left + (track.width * value) / 5;
    fireEvent.pointerDown(thumb, { clientX: from.left + from.width / 2, clientY: y, pointerId: 1, button: 0 });
    for (const value of values) fireEvent.pointerMove(document, { clientX: x(value), clientY: y, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: x(values[values.length - 1]), clientY: y, pointerId: 1 });
  };
  return { ...view, canvas, history, entry, drag };
}

it('folds a drag of the color slider into one entry, and undoes it in one step', async () => {
  const { canvas, getByRole, history, drag } = await atHome();
  drag(1, 2, 3);
  // Inside Start's top-left corner: the slider's fourth color.
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#fdd0a2');
  expect(history()).toEqual(['Earliest retained state', 'Color']);

  fireEvent.click(getByRole('button', { name: 'Undo' }));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#9ecae1');
  expect(getByRole('status', { name: 'Last step' }).textContent).toBe('Last step: undo: Color');

  fireEvent.click(getByRole('button', { name: 'Redo' }));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#fdd0a2');
});

it('starts a new entry for each drag, once the end of the last seals it', async () => {
  const { history, drag } = await atHome();
  drag(1);
  drag(2);
  expect(history()).toEqual(['Earliest retained state', 'Color', 'Color']);
});

it('jumps to any entry in the list, keeping the ones after it to redo', async () => {
  const { canvas, getByRole, history, entry } = await atHome();
  fireEvent.click(getByRole('button', { name: 'Add box' }));
  fireEvent.click(getByRole('button', { name: 'Recolor' }));
  // Inside the Work box's top-left corner, which Recolor fills with Start's blue.
  await expect.poll(() => colorAt(canvas, 235, 55)).toBe('#9ecae1');

  // Back past both: the added box's slot is bare page again.
  fireEvent.click(entry('Earliest retained state'));
  await expect.poll(() => colorAt(canvas, 55, 195)).toBe('#ffffff');
  expect(colorAt(canvas, 235, 55)).toBe('#a1d99b');
  expect(history()).toEqual(['Earliest retained state', 'Add box', 'Recolor']);

  fireEvent.click(entry('Add box'));
  await expect.poll(() => colorAt(canvas, 55, 195)).toBe('#dadaeb');
  expect(colorAt(canvas, 235, 55)).toBe('#a1d99b');
});

it('keeps the newest 20 entries', async () => {
  const { getByRole, history } = await atHome();
  for (let i = 0; i < 25; i++) fireEvent.click(getByRole('button', { name: 'Move group' }));
  expect(history()).toHaveLength(21);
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

it('gives the chosen width back after a drag canceled in a narrower frame', async () => {
  await page.viewport(1000, 700);
  const view = render(<div style={{ width: 1000, height: 600 }}><Stoat /></div>);
  const frame = view.container.firstElementChild as HTMLElement;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  const seam = view.getByRole('separator', { name: 'Resize panels' });
  const width = () => panels.getBoundingClientRect().width;
  await expect.poll(width).toBe(260);

  // The frame narrows until it shows less than the 260 chosen; a drag narrows it further, and Escape cancels it.
  frame.style.width = '810px';
  await expect.poll(width).toBeLessThan(260);
  const shown = width();
  const from = seam.getBoundingClientRect().left;
  fireEvent.pointerDown(seam, { clientX: from, clientY: 300, pointerId: 1, button: 0 });
  fireEvent.pointerMove(seam, { clientX: from + 10, clientY: 300, pointerId: 1 });
  await expect.poll(width).toBeLessThan(shown);
  fireEvent.keyDown(seam, { key: 'Escape' });
  await expect.poll(width).toBe(shown);

  frame.style.width = '1000px';
  await expect.poll(width).toBe(260);
});
