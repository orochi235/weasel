import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

const WIDTH_RECORD = 'stoat.prefs.panels.width';

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

function colorAt(canvas: HTMLCanvasElement, x: number, y: number): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  return pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr)).join();
}

/** Stoat in a frame of its own, once its canvas has the size its stage gives it. */
async function inFrame(width: number, height = 800) {
  await page.viewport(width, height);
  const view = render(<div style={{ width, height }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const stage = view.container.querySelector<HTMLElement>('.stoat-stage')!;
  const canvas = stage.querySelector('canvas')!;
  // Stacked, there is no seam.
  const seam = view.container.querySelector<HTMLElement>('.stoat-seam');
  const panels = view.getByRole('complementary', { name: 'Panels' });
  const settled = async () => {
    await expect.poll(() => canvas.getBoundingClientRect().width).toBe(stage.clientWidth);
    // The canvas learns its new size from a resize observer, a frame after layout; Fit page fits the size it knows.
    await expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  };
  await settled();
  return { view, app, stage, canvas, seam, panels, settled };
}

it.each([1024, 832, 420])('keeps the widest sidebar inside a %ipx frame, and fits the whole page beside it', async (width) => {
  const { view, app, canvas, seam, panels, settled } = await inFrame(width);
  if (seam) fireEvent.keyDown(seam, { key: 'End' });
  await settled();
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(panels.scrollWidth).toBe(panels.clientWidth);

  // Just inside each of the page's corners the canvas shows the page, and in its margin it shows nothing.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 32) / 600, (h - 32) / 300);
  const onPage = () => [
    colorAt(canvas, w / 2 + 300 * scale - 4, h / 2 + 150 * scale - 4) !== colorAt(canvas, w - 4, h / 2),
    colorAt(canvas, w / 2 + 300 * scale - 4, h / 2 - 150 * scale + 4) !== colorAt(canvas, w - 4, h / 2),
  ];
  await expect.poll(onPage).toEqual([true, true]);
});

it('holds the width it shows to the frame, and leaves the preference as it was', async () => {
  const record = JSON.stringify({ $at: 0, value: 480 });
  localStorage.setItem(WIDTH_RECORD, record);
  const { view, panels } = await inFrame(600);
  await expect.poll(() => panels.clientWidth).toBeLessThan(480);
  expect(localStorage.getItem(WIDTH_RECORD)).toBe(record);

  await page.viewport(1280, 800);
  view.container.querySelector<HTMLElement>('div')!.style.width = '1280px';
  await expect.poll(() => panels.clientWidth).toBe(480);
});

it.each([700, 420])('keeps the dispatch log and the panels in reach in a short frame %ipx wide', async (width) => {
  const { view, app, stage, seam, panels } = await inFrame(width, 300);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  expect(stage.clientHeight).toBe(320);
  expect(log.clientHeight).toBeGreaterThanOrEqual(96);
  app.scrollTop = app.scrollHeight;
  const bottom = app.getBoundingClientRect().bottom;
  expect(panels.getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom);
  expect(log.getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom);
  if (width === 700) {
    const column = view.container.querySelector<HTMLElement>('.stoat-main')!;
    const heights = [column, seam!, panels].map((el) => el.getBoundingClientRect().height);
    expect(heights).toEqual([heights[0], heights[0], heights[0]]);
  }
});

it.each(['dragged there', 'stored by an earlier visit'])('fits the overview in the sidebar at its least width, %s', async (how) => {
  if (how !== 'dragged there') localStorage.setItem(WIDTH_RECORD, JSON.stringify({ $at: 0, value: 200 }));
  const { seam, panels } = await inFrame(1024);
  if (how === 'dragged there') fireEvent.keyDown(seam!, { key: 'Home' });
  // The least width the seam and the preference allow is the overview's, and the panels get all of it inside the
  // sidebar's border and scrollbar: no width between does nothing.
  await expect.poll(() => panels.clientWidth).toBe(240);
  expect(Number(seam!.getAttribute('aria-valuemin'))).toBe(240);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});

it('opens a narrow frame on the whole page with a wide sidebar stored, before Fit page is pressed', async () => {
  localStorage.setItem(WIDTH_RECORD, JSON.stringify({ $at: 0, value: 480 }));
  const { view, canvas } = await inFrame(380);
  expect(view.container.querySelector('.stoat-body')!.hasAttribute('data-stacked')).toBe(true);
  // Just inside two of the page's corners the canvas shows the page, at the size the stacked layout gives it.
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 32) / 600, (h - 32) / 300);
  const onPage = () => [
    colorAt(canvas, w / 2 + 300 * scale - 4, h / 2 + 150 * scale - 4) !== colorAt(canvas, w - 4, h / 2),
    colorAt(canvas, w / 2 - 300 * scale + 4, h / 2 - 150 * scale + 4) !== colorAt(canvas, w - 4, h / 2),
  ];
  await expect.poll(onPage).toEqual([true, true]);
});

it('docks the last-operation panel and the open keymap apart on a narrow stage', async () => {
  const { view, stage, canvas, seam, settled } = await inFrame(700);
  fireEvent.keyDown(seam!, { key: 'End' });
  await settled();
  expect(stage.clientWidth).toBeLessThan(220);
  const rect = canvas.getBoundingClientRect();
  const pointer = (type: string, x: number, y: number) => canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + x, clientY: rect.top + y,
  }));
  const tap = (key: string) => {
    for (const type of ['keydown', 'keyup']) {
      window.dispatchEvent(new KeyboardEvent(type, { key, code: `Key${key.toUpperCase()}`, bubbles: true, cancelable: true }));
    }
  };
  // R is the box tool's key; a drag draws a box, and the panel offers the draw's options.
  tap('r');
  await expect.poll(() => view.getByRole('button', { name: 'Box' }).getAttribute('aria-current')).toBe('true');
  pointer('pointerdown', 30, 120);
  for (let i = 1; i <= 10; i++) pointer('pointermove', 30 + i * 10, 120 + i * 8);
  pointer('pointerup', 130, 200);
  const panel = await view.findByRole('region', { name: 'Draw box' });
  tap('a');
  const keymap = view.container.querySelector<HTMLElement>('.stoat-keymap')!;
  await expect.poll(() => keymap.textContent).toContain('Arrange');

  const inside = stage.getBoundingClientRect();
  const [keys, ops] = [keymap.getBoundingClientRect(), panel.getBoundingClientRect()];
  for (const r of [keys, ops]) {
    expect(r.left).toBeGreaterThanOrEqual(inside.left);
    expect(r.right).toBeLessThanOrEqual(inside.right + 1);
    expect(r.top).toBeGreaterThanOrEqual(inside.top);
    expect(r.bottom).toBeLessThanOrEqual(inside.bottom + 1);
  }
  const overlap = keys.left < ops.right && ops.left < keys.right && keys.top < ops.bottom && ops.top < keys.bottom;
  expect(overlap).toBe(false);
});
