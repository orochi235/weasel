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
  const find = (selector: string) => view.container.querySelector<HTMLElement>(selector)!;
  const [app, body, stage] = ['.stoat', '.stoat-body', '.stoat-stage'].map(find);
  // Stacked, there is no seam.
  const seam = view.container.querySelector<HTMLElement>('.stoat-seam');
  const canvas = stage.querySelector('canvas')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  const settled = async () => {
    await expect.poll(() => canvas.getBoundingClientRect().width).toBe(stage.clientWidth);
    // The canvas learns its new size from a resize observer, a frame after layout; Fit page fits the size it knows.
    await expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  };
  await settled();
  return { view, app, body, stage, canvas, seam, panels, settled };
}

/** Whether the first page is whole in the canvas: paper just inside its left and right edges, and none just outside
 *  its left one. The second page lies to its right, so the right edge has paper on both sides. */
function showsPage(canvas: HTMLCanvasElement): boolean {
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 32) / 600, (h - 32) / 300);
  const bare = colorAt(canvas, 4, 4);
  const at = (x: number) => colorAt(canvas, w / 2 + x, h / 2 + 150 * scale - 4);
  return at(-300 * scale - 4) === bare && at(-300 * scale + 4) !== bare && at(300 * scale - 4) !== bare;
}

it.each([1024, 832, 420])('keeps the widest sidebar inside a %ipx frame, and shows the whole page beside it', async (width) => {
  const { view, app, canvas, seam, panels, settled } = await inFrame(width);
  // The view it opens in, at the size the canvas has.
  await expect.poll(() => showsPage(canvas)).toBe(true);
  if (seam) fireEvent.keyDown(seam, { key: 'End' });
  await settled();
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  await expect.poll(() => showsPage(canvas)).toBe(true);
});

it('puts the panels under a canvas narrower than its 560px in a frame too narrow for both', async () => {
  const { body, stage, panels } = await inFrame(380);
  expect(body.hasAttribute('data-stacked')).toBe(true);
  expect(stage.clientWidth).toBeLessThan(560);
  expect(panels.getBoundingClientRect().top).toBeGreaterThanOrEqual(stage.getBoundingClientRect().bottom);
  expect(body.scrollWidth).toBe(body.clientWidth);
});

it('keeps the narrowest sidebar wide enough for the overview it holds', async () => {
  const { view, seam, panels } = await inFrame(1024);
  fireEvent.keyDown(seam!, { key: 'Home' });
  const overview = view.getByRole('group', { name: 'Overview' });
  await expect.poll(() => panels.clientWidth).toBeGreaterThanOrEqual(overview.getBoundingClientRect().width);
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

it.each([700, 420])('keeps the dispatch log and the panels in reach in a short frame %ipx wide', async (width) => {
  const { view, app, stage, seam, panels } = await inFrame(width, 300);
  const log = view.getByRole('list', { name: 'Dispatches' });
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
