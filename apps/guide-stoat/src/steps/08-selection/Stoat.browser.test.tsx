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

/** The extend key is Cmd on Apple platforms and Ctrl elsewhere; holding both extends on either. */
const EXTEND = { metaKey: true, ctrlKey: true };
/** Just left of Start's left edge, on the backdrop: where Start's selection outline is drawn. */
const BESIDE_START = { x: 38, y: 90 };

/** Stoat at 100%, where a world unit is a CSS pixel. */
async function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  fireEvent.click(view.getByRole('button', { name: '100%' }));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#9ecae1');
  const list = view.getByRole('listbox', { name: 'Boxes' });
  const rows = () => within(list).getAllByRole('option').map((option) => option.textContent);
  const selected = () => within(list).queryAllByRole('option', { selected: true }).map((option) => option.textContent);
  const row = (name: string) => within(list).getByRole('option', { name });
  return { ...view, canvas, rows, selected, row };
}

it('selects from the list under the click policy, and the canvas outlines what is selected', async () => {
  const { canvas, row, selected } = await atHome();
  expect(colorAt(canvas, BESIDE_START.x, BESIDE_START.y)).toBe('#eef2f7');

  fireEvent.click(row('Start'));
  await expect.poll(() => colorAt(canvas, BESIDE_START.x, BESIDE_START.y)).toBe('#f0e0a8');
  expect(selected()).toEqual(['Start']);

  // A range walks the rows from Start to Done; the group holds Work and Done, so the selection keeps the group.
  fireEvent.click(row('Done'), { shiftKey: true });
  expect(selected()).toEqual(['Start', 'Group (Work, Done)']);

  fireEvent.click(row('Start'), EXTEND);
  expect(selected()).toEqual(['Group (Work, Done)']);
  await expect.poll(() => colorAt(canvas, BESIDE_START.x, BESIDE_START.y)).toBe('#eef2f7');
});

it('groups the selection as one entry, and undo puts the selection back', async () => {
  const { canvas, getByRole, row, rows, selected } = await atHome();
  fireEvent.click(row('Work'));
  fireEvent.click(row('Done'), EXTEND);
  fireEvent.click(getByRole('button', { name: 'Group' }));
  expect(rows()).toEqual(['Start', 'Group (Group (Work, Done))', 'Group (Work, Done)', 'Work', 'Done']);
  expect(selected()).toEqual(['Group (Work, Done)']);
  // Inside the Work box's top-left corner: grouping moved nothing on screen.
  expect(colorAt(canvas, 235, 55)).toBe('#a1d99b');

  // Selecting is not an edit: undo takes back the group, and the selection it was made from comes back.
  fireEvent.click(row('Start'));
  fireEvent.click(getByRole('button', { name: 'Undo' }));
  expect(rows()).toEqual(['Start', 'Group (Work, Done)', 'Work', 'Done']);
  expect(selected()).toEqual(['Work', 'Done']);
});

it('ungroups a group, leaving its boxes where they were', async () => {
  const { canvas, getByRole, row, rows, selected } = await atHome();
  fireEvent.click(row('Group (Work, Done)'));
  fireEvent.click(getByRole('button', { name: 'Ungroup' }));
  expect(rows()).toEqual(['Start', 'Work', 'Done']);
  expect(selected()).toEqual(['Work', 'Done']);
  expect(getByRole('button', { name: 'Move group' })).toBeDisabled();
  await expect.poll(() => colorAt(canvas, 235, 55)).toBe('#a1d99b');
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
