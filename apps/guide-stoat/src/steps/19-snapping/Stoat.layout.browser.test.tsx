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
  return { view, app, stage, canvas, panels };
}

it.each([900, 420])('keeps the widest sidebar inside a %ipx frame, and fits the whole page and the rulers beside it', async (width) => {
  const { view, app, stage, canvas, panels } = await inFrame(width, 'End');
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  // The top ruler spans the canvas as it is now, not the canvas's widest.
  const topRuler = stage.querySelector('[data-unit] svg')!;
  await expect.poll(() => Number(topRuler.getAttribute('width'))).toBeCloseTo(canvas.getBoundingClientRect().width, 0);

  // Just inside each of the page's corners the canvas shows the page, and in its margin it shows nothing.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 32) / 600, (h - 32) / 300);
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => ({ x: w / 2 + x * (300 * scale - 4), y: h / 2 + y * (150 * scale - 4) })));
  const onPage = () => corners.map(({ x, y }) => colorAt(canvas, x, y) !== colorAt(canvas, 4, h / 2));
  await expect.poll(onPage).toEqual([true, true, true, true]);
});

it('keeps the whole overview in the sidebar at its narrowest', async () => {
  const { panels } = await inFrame(900, 'Home');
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
