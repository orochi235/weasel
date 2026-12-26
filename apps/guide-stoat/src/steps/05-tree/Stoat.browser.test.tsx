import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { BACKDROP, Stoat } from './Stoat';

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
  return { ...view, canvas };
}

it('moves the group by writing its pose, and leaves the box outside it alone', async () => {
  const { canvas, getByRole } = await atHome();
  // Below the Work box: the backdrop.
  await expect.poll(() => colorAt(canvas, 245, 145)).toBe(BACKDROP);

  fireEvent.click(getByRole('button', { name: 'Move group' }));
  // Work, a member, came 40 units down with its group; Start did not move.
  await expect.poll(() => colorAt(canvas, 245, 145)).toBe('#a1d99b');
  expect(colorAt(canvas, 60, 50)).toBe('#9ecae1');
});

it('turns the group about its center, members and all', async () => {
  const { canvas, getByRole } = await atHome();
  // Below the Done box's right end: the backdrop.
  await expect.poll(() => colorAt(canvas, 490, 135)).toBe(BACKDROP);

  fireEvent.click(getByRole('button', { name: 'Turn group' }));
  // Turned 15 degrees about (370, 80), the Done box's right end swings down over this point.
  await expect.poll(() => colorAt(canvas, 490, 135)).not.toBe(BACKDROP);
});

it('hides the backdrop layer, and lists the tree in paint order', async () => {
  const { canvas, getByRole } = await atHome();
  // Each row of the list: how deep it is nested, and its name. A layer's row is at level 1.
  const rows = () => within(getByRole('treegrid', { name: 'Paint order' })).getAllByRole('row')
    .map((row) => `${row.getAttribute('aria-level')} ${row.textContent}`);
  expect(rows()).toEqual([
    '1 backdrop layer', '2 backdrop',
    '1 boxes layer', '2 start', '3 start-label', '2 group', '3 work', '4 work-label', '3 done', '4 done-label',
  ]);

  // The backdrop is locked through its layer, not by a flag of its own.
  const pressed = (name: string) => getByRole('button', { name }).getAttribute('aria-pressed');
  expect(pressed('Lock backdrop layer')).toBe('true');
  expect(pressed('Lock backdrop')).toBe('false');
  fireEvent.click(getByRole('button', { name: 'Lock backdrop layer' }));
  expect(pressed('Lock backdrop layer')).toBe('false');

  // Between the Start box and the group, the backdrop covers the page; hidden, the page shows.
  expect(colorAt(canvas, 185, 85)).toBe(BACKDROP);
  fireEvent.click(getByRole('checkbox', { name: 'Show backdrop layer' }));
  await expect.poll(() => colorAt(canvas, 185, 85)).toBe('#ffffff');
});

it('moves the seam with a drag until the sidebar meets the edge of the frame', async () => {
  await page.viewport(1000, 700);
  const view = render(<div style={{ width: 832, height: 600 }}><Stoat /></div>);
  const body = view.container.querySelector('.stoat-body')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  const seam = view.getByRole('separator', { name: 'Resize panels' });
  const left = () => seam.getBoundingClientRect().left;
  fireEvent.keyDown(seam, { key: 'Home' });
  await expect.poll(() => panels.getBoundingClientRect().width).toBe(200);

  const from = left();
  fireEvent.pointerDown(seam, { clientX: from, clientY: 300, pointerId: 1, button: 0 });
  fireEvent.pointerMove(seam, { clientX: from - 20, clientY: 300, pointerId: 1 });
  await expect.poll(left).toBeCloseTo(from - 20, 0);
  fireEvent.pointerUp(seam, { clientX: from - 20, clientY: 300, pointerId: 1 });

  // End takes the sidebar as wide as the frame allows, and no wider: the seam stops beside the canvas.
  fireEvent.keyDown(seam, { key: 'End' });
  await expect.poll(left).toBeCloseTo(body.getBoundingClientRect().left + 560, 0);
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(body.getBoundingClientRect().right);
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
