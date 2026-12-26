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

it('keeps the canvas at 560 by 320 in a wide frame', async () => {
  const { stage, canvas } = await inFrame(1200);
  expect([stage.clientWidth, stage.clientHeight]).toEqual([560, 320]);
  expect(canvas.getBoundingClientRect().height).toBe(320);
});

it.each([832, 420])('keeps the widest sidebar inside a %ipx frame, and fits the whole page beside it', async (width) => {
  const { view, app, canvas, seam, panels, settled } = await inFrame(width);
  if (seam) fireEvent.keyDown(seam, { key: 'End' });
  await settled();
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(panels.scrollWidth).toBe(panels.clientWidth);

  // Just inside each of the first page's corners the canvas shows something other than the margin above its left.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 32) / 600, (h - 32) / 300);
  const margin = () => colorAt(canvas, 4, 4);
  const onPage = () => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sy]) => (
    colorAt(canvas, w / 2 + sx * (300 * scale - 6), h / 2 + sy * (150 * scale - 6)) !== margin()
  ));
  await expect.poll(onPage).toEqual([true, true, true, true]);
});

it('keeps the whole overview in the sidebar at the seam\'s least width', async () => {
  const { seam, panels, settled } = await inFrame(1200);
  fireEvent.keyDown(seam!, { key: 'Home' });
  await settled();
  expect(panels.clientWidth).toBeGreaterThanOrEqual(240);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});

it('holds the width it shows to the frame, and leaves the preference as it was', async () => {
  const record = JSON.stringify({ $at: 0, value: 480 });
  localStorage.setItem(WIDTH_RECORD, record);
  const { view, panels } = await inFrame(600);
  await expect.poll(() => panels.getBoundingClientRect().width).toBeLessThan(480);
  expect(localStorage.getItem(WIDTH_RECORD)).toBe(record);

  await page.viewport(1280, 800);
  view.container.querySelector<HTMLElement>('div')!.style.width = '1280px';
  await expect.poll(() => panels.getBoundingClientRect().width).toBe(480);
});
