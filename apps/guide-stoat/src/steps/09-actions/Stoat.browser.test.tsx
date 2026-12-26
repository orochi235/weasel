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

/** Stoat at 100%, where a world unit is a CSS pixel, once the canvas has registered its actions. */
async function atHome() {
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  /** Why a button is disabled, or `null` for one that is not. The kit leaves a button that has a reason focusable,
   *  marked `aria-disabled` and described by the reason, so its tooltip can say why. */
  const reason = (name: string) => {
    const b = button(name) as HTMLButtonElement;
    if (b.disabled) return '';
    return b.getAttribute('aria-disabled') === 'true' ? b.getAttribute('aria-description') : null;
  };
  fireEvent.click(button('100%'));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#9ecae1');
  await expect.poll(() => reason('Delete')).toBe('selection-required');
  const list = view.getByRole('listbox', { name: 'Boxes' });
  const rows = () => within(list).getAllByRole('option').map((option) => option.textContent);
  const selected = () => within(list).queryAllByRole('option', { selected: true }).map((option) => option.textContent);
  const row = (name: string) => within(list).getByRole('option', { name });
  return { canvas, button, reason, rows, selected, row };
}

it('disables each button while its action refuses, and says why', async () => {
  const { reason, row } = await atHome();
  expect(reason('Group')).toBe('selection-required');
  expect(reason('Undo')).toBe('not-applicable');

  fireEvent.click(row('Start'));
  expect(reason('Delete')).toBeNull();
  expect(reason('Duplicate')).toBeNull();
  // Start is not a group, so there is nothing to ungroup.
  expect(reason('Ungroup')).toBe('not-applicable');
});

it('deletes and duplicates the selection, and undoes through the undo action', async () => {
  const { canvas, button, row, rows, selected } = await atHome();
  fireEvent.click(row('Start'));
  fireEvent.click(button('Delete'));
  expect(rows()).toEqual(['Group (Work, Done)', 'Work', 'Done']);
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#eef2f7');

  // Undo puts Start back, selected as it was.
  fireEvent.click(button('Undo'));
  expect(selected()).toEqual(['Start']);
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#9ecae1');

  // The copy lands 12 units right and down of Start, and is what is selected now.
  fireEvent.click(button('Duplicate'));
  expect(rows().filter((name) => name === 'Start')).toHaveLength(2);
  expect(selected()).toEqual(['Start']);
  await expect.poll(() => colorAt(canvas, 165, 60)).toBe('#9ecae1');
});

it('groups with the kit action, under one parent or across two', async () => {
  const { canvas, button, reason, row, rows, selected } = await atHome();
  fireEvent.click(row('Work'));
  fireEvent.click(row('Done'), EXTEND);
  fireEvent.click(button('Group'));
  expect(rows()).toEqual(['Start', 'Group (Group (Work, Done))', 'Group (Work, Done)', 'Work', 'Done']);
  expect(selected()).toEqual(['Group (Work, Done)']);

  fireEvent.click(button('Undo'));
  expect(selected()).toEqual(['Work', 'Done']);

  // Start is a root and Work sits in the group: the kit's group takes both, and Work stays where it was drawn.
  fireEvent.click(row('Start'));
  fireEvent.click(row('Work'), EXTEND);
  expect(reason('Group')).toBeNull();
  fireEvent.click(button('Group'));
  expect(selected()).toEqual(['Group (Start, Work)']);
  await expect.poll(() => colorAt(canvas, 235, 55)).toBe('#a1d99b');
});

it('nudges by the params its button passes, and Add box refuses with its own reason', async () => {
  const { canvas, button, reason, row } = await atHome();
  fireEvent.click(row('Start'));
  fireEvent.click(button('Nudge right 10'));
  // Start spanned x 40 to 160; ten units right, its left end is backdrop and its right end has grown.
  await expect.poll(() => colorAt(canvas, 165, 60)).toBe('#9ecae1');
  expect(colorAt(canvas, 44, 60)).toBe('#eef2f7');

  for (let i = 0; i < 4; i++) fireEvent.click(button('Add box'));
  expect(reason('Add box')).toBe('The row is full');
});

it('extends selection with Shift+Arrow in the Boxes list', async () => {
  const { row, selected } = await atHome();
  const start = row('Start');
  start.focus();
  fireEvent.click(start);
  fireEvent.keyDown(start, { key: 'ArrowDown', shiftKey: true });
  expect(selected()).toEqual(['Start', 'Group (Work, Done)']);
});

it('stops the seam where the panels reach the edge of the frame, and gives the width back when it widens', async () => {
  await page.viewport(1280, 700);
  const view = render(<div style={{ width: 1200, height: 560 }}><Stoat /></div>);
  const frame = view.container.firstElementChild as HTMLElement;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  const seam = view.getByRole('separator', { name: 'Resize panels' });
  const width = () => panels.getBoundingClientRect().width;
  fireEvent.keyDown(seam, { key: 'End' });
  await expect.poll(width).toBe(480);

  frame.style.width = '832px';
  await expect.poll(width).toBeLessThan(480);
  fireEvent.keyDown(seam, { key: 'End' });
  const edge = () => panels.getBoundingClientRect().right - frame.getBoundingClientRect().right;
  expect(edge()).toBeLessThanOrEqual(0);
  expect(view.container.querySelector('.stoat-stage')!.clientWidth).toBe(560);

  frame.style.width = '1200px';
  await expect.poll(width).toBe(480);
});

it('keeps the panels as tall as the canvas in a short, narrow frame', async () => {
  await page.viewport(1280, 700);
  const view = render(<div style={{ width: 400, height: 260, overflow: 'auto' }}><Stoat /></div>);
  expect(view.getByRole('complementary', { name: 'Panels' }).clientHeight).toBeGreaterThanOrEqual(320);
});

it('leaves the least canvas beside the panels in a 220px frame', async () => {
  await page.viewport(220, 700);
  const view = render(<div style={{ width: 220, height: 700 }}><Stoat /></div>);
  const body = view.container.querySelector<HTMLElement>('.stoat-body')!;
  const stage = view.container.querySelector<HTMLElement>('.stoat-stage')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  await expect.poll(() => body.clientWidth).toBeGreaterThan(0);
  await expect.poll(() => stage.clientWidth).toBeGreaterThanOrEqual(160);
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(body.getBoundingClientRect().right);
});
