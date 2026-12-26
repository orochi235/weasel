import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

afterEach(() => {
  cleanup();
  // The seam's width is a preference, kept in local storage, which each test sets.
  localStorage.clear();
});

type At = { x: number; y: number };

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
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

it.each([832, 420])('keeps the widest sidebar inside a %ipx frame, and fits the whole page beside it', async (width) => {
  const { view, app, stage, canvas, panels } = await inFrame(width, 'End');
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(app.scrollWidth).toBe(app.clientWidth);

  // Just inside each of the first page's corners the canvas shows the paper, and in its margin it shows none.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 32) / 600, (h - 32) / 300);
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => ({ x: w / 2 + x * (300 * scale - 4), y: h / 2 + y * (150 * scale - 4) })));
  const onPage = () => corners.map((at) => colorAt(canvas, at) !== colorAt(canvas, { x: 4, y: h / 2 }));
  await expect.poll(onPage).toEqual([true, true, true, true]);

  // The chrome over the canvas sits on the narrowed stage: the keymap's keys and the first page's caption.
  const inside = stage.getBoundingClientRect();
  for (const selector of ['.stoat-keymap', '.stoat-page-caption']) {
    const rect = view.container.querySelector(selector)!.getBoundingClientRect();
    expect(rect.left).toBeGreaterThanOrEqual(inside.left);
    expect(rect.right).toBeLessThanOrEqual(inside.right + 1);
  }
});

it('keeps the whole overview in the sidebar at its narrowest', async () => {
  const { panels } = await inFrame(832, 'Home');
  expect(panels.clientWidth).toBeGreaterThanOrEqual(240);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});
