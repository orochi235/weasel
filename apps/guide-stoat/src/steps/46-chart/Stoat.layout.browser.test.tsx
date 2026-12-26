import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { PAGE_SIZE } from './document';
import { LARGE_PAGE_SIZE } from './large';
import { Stoat } from './Stoat';

const WIDTH_RECORD = 'stoat.prefs.panels.width';
/** What the frame's fit leaves between a page and the canvas's edge, in CSS pixels: its default. */
const FIT_PADDING = 24;
const BUILT = { timeout: 30_000 };

/** Stoat keeps its preferences and its session in the page's `localStorage`, which every test shares. */
function forget() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.')) localStorage.removeItem(key);
}
beforeEach(forget);
afterEach(async () => {
  cleanup();
  // An unmounting Stoat saves its session at once, so the records are removed after it has.
  await new Promise((done) => setTimeout(done, 50));
  forget();
});

/** Stoat in a frame of its own, once its canvas has the size its stage gives it. */
async function inFrame(width: number) {
  await page.viewport(width, 900);
  const view = render(<div style={{ width, height: 900 }}><Stoat /></div>);
  const find = (selector: string) => view.container.querySelector<HTMLElement>(selector)!;
  const [app, body, stage, seam, panels] = ['.stoat', '.stoat-body', '.stoat-stage', '.stoat-seam', '.stoat-side'].map(find);
  const canvas = stage.querySelector('canvas')!;
  // The canvas learns its new size from a resize observer, a frame after layout.
  const settled = () => expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  await settled();
  return { view, app, body, stage, seam, panels, canvas, settled };
}

/** Whether the first page, of this size, is whole in the canvas: paper just inside its left and right edges, and none
 *  left of it. The next page may be close on its right. */
function showsPage(canvas: HTMLCanvasElement, size: { width: number; height: number }): boolean {
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const dpr = canvas.width / w;
  const scale = Math.min((w - 2 * FIT_PADDING) / size.width, (h - 2 * FIT_PADDING) / size.height);
  const at = (x: number, y: number) => pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr)).join();
  const bare = at(4, 4);
  const half = (size.width * scale) / 2;
  const row = (x: number) => at(w / 2 + x, h / 2);
  return row(-half - 4) === bare && row(-half + 4) !== bare && row(half - 4) !== bare;
}

it.each([1024, 832, 600, 420])('keeps the widest sidebar inside a %ipx frame, and shows the whole page beside it', async (width) => {
  const { view, app, seam, panels, canvas, settled } = await inFrame(width);
  // The view it opens in, at the size the canvas has.
  await expect.poll(() => showsPage(canvas, PAGE_SIZE)).toBe(true);
  fireEvent.keyDown(seam, { key: 'End' });
  await settled();
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
  // Stoat hears of the canvas's new size a task after layout, so an early click fits the size before it.
  await expect.poll(() => {
    fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
    return showsPage(canvas, PAGE_SIZE);
  }).toBe(true);
});

it('fits a whole page of the large document in the narrowest canvas', async () => {
  const { view, seam, canvas, settled } = await inFrame(600);
  fireEvent.keyDown(seam, { key: 'End' });
  await settled();
  const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
  const choose = async (row: RegExp) => {
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: 'File' }));
    fireEvent.click(within(await view.findByRole('menu')).getByRole('menuitem', { name: row }));
    await expect.poll(() => view.queryByRole('menu'), BUILT).toBeNull();
  };
  await choose(/^Open large document/);
  await expect.poll(() => showsPage(canvas, LARGE_PAGE_SIZE), BUILT).toBe(true);
  // A new document, so the session saved on unmount is a small one.
  await choose(/^New/);
  await expect.poll(() => showsPage(canvas, PAGE_SIZE), BUILT).toBe(true);
});

it('puts the panels under the canvas in a frame too narrow for both, and scrolls to them', async () => {
  const { body, stage, seam, panels } = await inFrame(400);
  expect(seam.getBoundingClientRect().width).toBe(0);
  expect(panels.getBoundingClientRect().top).toBeGreaterThanOrEqual(stage.getBoundingClientRect().bottom);
  body.scrollTop = body.scrollHeight;
  expect(panels.getBoundingClientRect().bottom).toBeLessThanOrEqual(body.getBoundingClientRect().bottom + 1);
  expect(body.scrollWidth).toBe(body.clientWidth);
});

it('holds the width it shows to the frame, and leaves the preference as it was', async () => {
  const record = JSON.stringify({ $at: 0, value: 480 });
  localStorage.setItem(WIDTH_RECORD, record);
  const { view, seam } = await inFrame(600);
  await expect.poll(() => Number(seam.getAttribute('aria-valuenow'))).toBeLessThan(480);
  expect(localStorage.getItem(WIDTH_RECORD)).toBe(record);
  await page.viewport(1280, 900);
  view.container.querySelector<HTMLElement>('div')!.style.width = '1280px';
  await expect.poll(() => seam.getAttribute('aria-valuenow')).toBe('480');
});

it.each(['dragged there', 'stored by an earlier visit'])('fits the overview in the sidebar at its least width, %s', async (how) => {
  if (how !== 'dragged there') localStorage.setItem(WIDTH_RECORD, '200');
  const { seam, panels } = await inFrame(832);
  if (how === 'dragged there') fireEvent.keyDown(seam, { key: 'Home' });
  await expect.poll(() => seam.getAttribute('aria-valuenow')).toBe('240');
  expect(panels.clientWidth).toBeGreaterThanOrEqual(240);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});

it.each(['ltr', 'rtl'] as const)('moves the seam the way it is arrowed in a %s layout', async (dir) => {
  await page.viewport(1200, 900);
  const view = render(<div dir={dir} style={{ height: 900 }}><Stoat /></div>);
  const seam = view.getByRole('separator', { name: 'Resize panels' });
  const left = () => seam.getBoundingClientRect().left;
  const from = left();
  expect(view.getByRole('complementary', { name: 'Sidebar' }).getBoundingClientRect().left < from).toBe(dir === 'rtl');
  fireEvent.keyDown(seam, { key: 'ArrowRight' });
  await expect.poll(left).toBeGreaterThan(from);
});

it('leaves the overview its whole width at the least sidebar, under classic scrollbars and panels that scroll', async () => {
  // A scrollbar that takes room, as a system set to always show them draws one. Chromium styles a scroller's bar with
  // `::-webkit-scrollbar` only while its `scrollbar-width` and `scrollbar-color` are `auto`, and the theme sets both.
  const classic = document.createElement('style');
  classic.textContent = [
    '.stoat-side { scrollbar-width: auto !important; scrollbar-color: auto !important; }',
    '.stoat-side::-webkit-scrollbar { width: 16px; }',
    '.stoat-side::-webkit-scrollbar-thumb { background: gray; }',
  ].join('\n');
  document.head.append(classic);
  try {
    localStorage.setItem(WIDTH_RECORD, JSON.stringify({ $at: 0, value: 240 }));
    // A frame too short for the overview and a tab's panel, as a long history makes the panels in a taller one.
    await page.viewport(832, 300);
    const view = render(<div style={{ width: 832, height: 300 }}><Stoat /></div>);
    const panels = view.container.querySelector<HTMLElement>('.stoat-side')!;
    const overview = view.container.querySelector<HTMLElement>('.stoat-overview')!;
    await expect.poll(() => panels.scrollHeight > panels.clientHeight).toBe(true);
    expect(panels.offsetWidth - panels.clientWidth).toBeGreaterThan(2);
    expect(panels.clientWidth).toBeGreaterThanOrEqual(240);
    expect(panels.scrollWidth).toBe(panels.clientWidth);
    const inner = panels.getBoundingClientRect().left + panels.clientLeft + panels.clientWidth;
    expect(overview.getBoundingClientRect().right).toBeLessThanOrEqual(inner);
  } finally {
    classic.remove();
  }
});
