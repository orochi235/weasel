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

/** On Start, clear of its label's text. */
const ON_START = { x: 60, y: 110 };
/** On the page below the backdrop, where nothing is. */
const EMPTY = { x: 300, y: 250 };
/** Just left of Start's left edge, on the backdrop: where Start's selection outline is drawn. */
const BESIDE_START = { x: 38, y: 90 };
/** The bindings this step adds, and the kit's delete key. */
const OURS = ['stoat.select', 'clearSelection', 'delete'];

/** Stoat at 100%, where a world unit is a CSS pixel, with ways to click the canvas, press a key, and read the logs. */
async function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  fireEvent.click(view.getByRole('button', { name: '100%' }));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#9ecae1');
  const rect = canvas.getBoundingClientRect();
  const pointer = (type: string, at: { x: number; y: number }, init: PointerEventInit) => canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y, ...init,
  }));
  const click = (at: { x: number; y: number }, init: PointerEventInit = {}) => {
    pointer('pointerdown', at, init);
    pointer('pointerup', at, init);
  };
  const press = (key: string) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key, code: key, bubbles: true, cancelable: true }));
  };
  const boxes = view.getByRole('listbox', { name: 'Boxes' });
  const selected = () => within(boxes).queryAllByRole('option', { selected: true }).map((option) => option.textContent);
  const rows = () => within(boxes).getAllByRole('option').map((option) => option.textContent);
  const log = view.getByRole('list', { name: 'Dispatches' });
  /** The newest record whose input line starts with `input`: that line, and each of this step's candidates as
   *  `[action, placed by, walk]`, in rank order. */
  const latest = (input: string) => {
    const item = within(log).queryAllByRole('listitem').find((li) => li.querySelector('p')!.textContent!.startsWith(input));
    if (!item) return null;
    const cells = within(item).getAllByRole<HTMLTableRowElement>('row').slice(1).map((tr) => [...tr.cells].map((td) => td.textContent));
    return {
      line: item.querySelector('p')!.textContent,
      candidates: cells.filter((c) => OURS.includes(c[0]!)).map((c) => [c[0], c[4], c[5]]),
    };
  };
  return { canvas, click, press, selected, rows, latest };
}

it('selects the box a click lands on, through the select binding', async () => {
  const { canvas, click, selected, latest } = await atHome();
  click(ON_START);
  await expect.poll(selected).toEqual(['Start']);
  await expect.poll(() => colorAt(canvas, BESIDE_START.x, BESIDE_START.y)).toBe('#f0e0a8');
  expect(latest('click')).toEqual({
    line: 'click ran stoat.select: handled',
    candidates: [['stoat.select', 'first', 'fired']],
  });
});

it('clears on empty canvas, where the clear binding outranks select by its target', async () => {
  const { click, selected, latest } = await atHome();
  click(ON_START);
  await expect.poll(selected).toEqual(['Start']);
  click(EMPTY);
  await expect.poll(selected).toEqual([]);
  expect(latest('click')).toEqual({
    line: 'click ran clearSelection: handled',
    candidates: [['clearSelection', 'first', 'fired'], ['stoat.select', 'specificity (target)', 'not-asked']],
  });
});

it('passes a Shift-click on empty canvas, which nothing else takes', async () => {
  const { click, selected, latest } = await atHome();
  click(ON_START);
  await expect.poll(selected).toEqual(['Start']);
  click(EMPTY, { shiftKey: true });
  await expect.poll(() => latest('click +shift')?.line).toBe('click +shift ran nothing: unhandled');
  expect(latest('click +shift')!.candidates).toEqual([['stoat.select', 'first', 'empty-handle']]);
  expect(selected()).toEqual(['Start']);
});

it('declines Delete with nothing selected, and deletes the selection once there is one', async () => {
  const { click, press, rows, latest } = await atHome();
  // A press on the canvas gives it the keys.
  click(EMPTY);
  press('Delete');
  await expect.poll(() => latest('key Delete')?.line).toBe('key Delete ran nothing: unhandled');
  expect(latest('key Delete')!.candidates).toEqual([['delete', 'first', 'declined: selection-required']]);

  click(ON_START);
  press('Delete');
  await expect.poll(() => latest('key Delete')?.line).toBe('key Delete ran delete: handled');
  await expect.poll(rows).not.toContain('Start');
});

it('keeps the widest sidebar beside the canvas, inside the frame', async () => {
  await page.viewport(900, 700);
  const view = render(<div style={{ width: 900, height: 700 }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  // The seam at its left end asks for the widest sidebar.
  fireEvent.keyDown(view.getByRole('separator', { name: 'Resize panels' }), { key: 'End' });
  await expect.poll(() => panels.getBoundingClientRect().width).toBeLessThan(480);
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(app.scrollWidth).toBe(app.clientWidth);
});

it('keeps the canvas column, the seam, and the panels one height in a short, narrow frame', async () => {
  await page.viewport(700, 260);
  const view = render(<div style={{ width: 700, height: 260 }}><Stoat /></div>);
  for (let i = 0; i < 4; i++) fireEvent.click(view.getByRole('button', { name: 'Add box' }));
  const canvas = view.container.querySelector('canvas')!;
  for (let i = 0; i < 20; i++) {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, isPrimary: true, button: 0, buttons: 1, clientX: canvas.getBoundingClientRect().left + 300, clientY: canvas.getBoundingClientRect().top + 250 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, isPrimary: true, button: 0, buttons: 0, clientX: canvas.getBoundingClientRect().left + 300, clientY: canvas.getBoundingClientRect().top + 250 }));
  }
  const log = view.getByRole('list', { name: 'Dispatches' });
  // The log full: it keeps the newest five records.
  await expect.poll(() => log.querySelectorAll('li').length).toBe(5);
  const main = view.container.querySelector<HTMLElement>('.stoat-main')!;
  const seam = view.getByRole('separator', { name: 'Resize panels' });
  const panels = view.getByRole('complementary', { name: 'Panels' });
  const heights = [main, seam, panels].map((el) => el.getBoundingClientRect().height);
  expect(heights[0]).toBeGreaterThanOrEqual(320);
  expect(heights).toEqual([heights[0], heights[0], heights[0]]);
  expect(log.scrollHeight).toBeGreaterThan(log.clientHeight);
  expect(panels.scrollHeight).toBeGreaterThan(panels.clientHeight);
});
