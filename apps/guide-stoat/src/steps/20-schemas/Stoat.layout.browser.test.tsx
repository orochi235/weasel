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
  // The rulers cover the canvas's top and left edges, so only the far corners are read.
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

it('scrolls a full dispatch log inside itself rather than growing the editor past its frame', async () => {
  const { view, app, canvas } = await inFrame(1024, 600);
  const log = view.getByRole('list', { name: 'Dispatches' });
  for (let i = 0; i < 5; i++) fireEvent.wheel(canvas, { deltaY: 10 });
  await expect.poll(() => log.children.length).toBe(5);
  expect(log.scrollHeight).toBeGreaterThan(log.clientHeight);
  expect(app.scrollHeight).toBe(app.clientHeight);
});

it('narrows the overview to its panel in a 240px frame, with nothing overflowing sideways', async () => {
  const { view, panels } = await inFrame(240);
  const overview = view.getByRole('group', { name: 'Overview' });
  const canvas = overview.querySelector('canvas')!;
  await expect.poll(() => canvas.getBoundingClientRect().width).toBeLessThan(240);
  expect(canvas.getBoundingClientRect().width).toBeLessThanOrEqual(overview.clientWidth);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});

/** The body's width at which the panels stop stacking: the least canvas, the seam, and the narrowest panels. */
function threshold(body: HTMLElement, panels: HTMLElement): number {
  const chrome = panels.offsetWidth - panels.clientWidth;
  return 160 + 5 + 240 + chrome + (body.getBoundingClientRect().width - body.clientWidth);
}

it('leaves the least canvas beside the widest panels, and stacks one pixel below that', async () => {
  const first = await inFrame(1024);
  const body = first.view.container.querySelector<HTMLElement>('.stoat-body')!;
  const at = threshold(body, first.panels);
  // The frame's width over the body's: what the app around the body takes.
  const around = 1024 - body.clientWidth;
  first.view.unmount();
  for (const [width, stacked] of [[at + around, false], [at + around - 1, true]] as const) {
    const { view, stage, seam } = await inFrame(width);
    const shown = view.container.querySelector<HTMLElement>('.stoat-body')!;
    await expect.poll(() => shown.hasAttribute('data-stacked')).toBe(stacked);
    if (!stacked) {
      fireEvent.keyDown(seam!, { key: 'End' });
      expect(seam!.getBoundingClientRect().width).toBe(5);
      await expect.poll(() => stage.getBoundingClientRect().width).toBeGreaterThanOrEqual(160);
    }
    view.unmount();
  }
});

it('stores nothing for a seam drag the frame stacks partway through', async () => {
  const record = JSON.stringify({ $at: 0, value: 320 });
  localStorage.setItem(WIDTH_RECORD, record);
  const { view, seam, panels } = await inFrame(1024);
  const from = seam!.getBoundingClientRect().left + 2;
  fireEvent.pointerDown(seam!, { clientX: from, clientY: 300, pointerId: 1, button: 0 });
  fireEvent.pointerMove(seam!, { clientX: from - 20, clientY: 300, pointerId: 1 });
  const frame = view.container.querySelector<HTMLElement>('div')!;
  await page.viewport(380, 800);
  frame.style.width = '380px';
  await expect.poll(() => view.container.querySelector('.stoat-seam')).toBeNull();
  fireEvent.pointerUp(document, { clientX: from - 20, clientY: 300, pointerId: 1 });
  await page.viewport(1024, 800);
  frame.style.width = '1024px';
  await expect.poll(() => panels.clientWidth).toBe(320);
  expect(localStorage.getItem(WIDTH_RECORD)).toBe(record);
});

it('fits the overview again when the sidebar\'s chrome changes with the body\'s width unchanged', async () => {
  const { seam, panels } = await inFrame(1024);
  fireEvent.keyDown(seam!, { key: 'Home' });
  await expect.poll(() => panels.scrollWidth).toBe(panels.clientWidth);
  // A wider border stands in for a scrollbar gutter appearing: the body is as wide as before.
  panels.style.borderInlineStartWidth = '24px';
  panels.style.borderInlineStartStyle = 'solid';
  // The overview's box narrows with the panels, so nothing overflows meanwhile: the panels' own width is the check.
  await expect.poll(() => panels.clientWidth).toBeGreaterThanOrEqual(240);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});
