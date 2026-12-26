import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

const WIDTH_RECORD = 'stoat.prefs.panels.width';
const RULERS_RECORD = 'stoat.prefs.rulers.visible';
const START = '#9ecae1';
/** What a page fitted to the canvas keeps clear on each side of it. */
const MARGIN = 24;

const record = (value: unknown) => JSON.stringify({ $at: 0, value });

function forget() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.')) localStorage.removeItem(key);
}
beforeEach(forget);
afterEach(async () => {
  cleanup();
  // An unmounting Stoat saves its session at once.
  await new Promise((done) => setTimeout(done, 50));
  forget();
});

/** The color a canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, x: number, y: number): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Stoat in a frame of its own, once its canvas has the size its stage gives it. */
async function inFrame(width: number) {
  await page.viewport(width, 800);
  const view = render(<div style={{ width, height: 800 }}><Stoat /></div>);
  const find = (selector: string) => view.container.querySelector<HTMLElement>(selector)!;
  const [app, body, main, stage, seam, panels] = ['', '-body', '-main', '-stage', '-seam', '-side'].map((part) => find(`.stoat${part}`));
  const canvas = stage.querySelector('canvas')!;
  const settled = async () => {
    await expect.poll(() => canvas.getBoundingClientRect().width).toBe(stage.clientWidth);
    // The canvas learns its new size from a resize observer, a frame after layout.
    await expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  };
  const resize = async (next: number) => {
    await page.viewport(next, 800);
    (view.container.firstElementChild as HTMLElement).style.width = `${next}px`;
  };
  await settled();
  return { view, app, body, main, stage, seam, panels, canvas, settled, resize };
}

/** Whether the first page is whole in the canvas: paper just inside its left and right edges, and none outside. */
function showsPage(canvas: HTMLCanvasElement): boolean {
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 2 * MARGIN) / 600, (h - 2 * MARGIN) / 300);
  const bare = colorAt(canvas, 4, 4);
  const at = (x: number) => colorAt(canvas, w / 2 + x, h / 2 + 150 * scale - 4);
  return at(-300 * scale - 4) === bare && at(-300 * scale + 4) !== bare && at(300 * scale - 4) !== bare;
}

it.each([1200, 832, 700, 420])('keeps the widest sidebar inside a %ipx frame, and shows the whole page beside it', async (width) => {
  const { view, app, main, seam, panels, canvas, settled } = await inFrame(width);
  // The view it opens in, at the size the canvas has.
  await expect.poll(() => showsPage(canvas)).toBe(true);
  fireEvent.keyDown(seam, { key: 'End' });
  await settled();
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
  expect(main.scrollWidth).toBe(main.clientWidth);
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  await expect.poll(() => showsPage(canvas)).toBe(true);
});

it('puts the panels under the canvas in a frame too narrow for both, and scrolls to them', async () => {
  const { body, stage, seam, panels, canvas } = await inFrame(400);
  await expect.poll(() => showsPage(canvas)).toBe(true);
  expect(seam.getBoundingClientRect().width).toBe(0);
  expect(panels.getBoundingClientRect().top).toBeGreaterThanOrEqual(stage.getBoundingClientRect().bottom);
  expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
  body.scrollTop = body.scrollHeight;
  expect(panels.getBoundingClientRect().bottom).toBeLessThanOrEqual(body.getBoundingClientRect().bottom + 1);
  expect(body.scrollWidth).toBe(body.clientWidth);
});

it('holds the width it shows to the frame, and leaves the preference as it was', async () => {
  localStorage.setItem(WIDTH_RECORD, record(480));
  const { seam, resize } = await inFrame(600);
  await expect.poll(() => Number(seam.getAttribute('aria-valuenow'))).toBeLessThan(480);
  expect(localStorage.getItem(WIDTH_RECORD)).toBe(record(480));
  await resize(1280);
  await expect.poll(() => seam.getAttribute('aria-valuenow')).toBe('480');
});

it('raises a width stored by an earlier visit to the overview it holds', async () => {
  localStorage.setItem(WIDTH_RECORD, record(200));
  const { seam, panels } = await inFrame(1200);
  expect(seam.getAttribute('aria-valuenow')).toBe('240');
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});

it('keeps a moved view when the frame narrows, and narrows the rulers with the canvas', async () => {
  localStorage.setItem(RULERS_RECORD, record(true));
  const { view, stage, canvas, settled, resize } = await inFrame(1200);
  fireEvent.click(view.getByRole('button', { name: '100%' }));
  await expect.poll(() => colorAt(canvas, 53, 53)).toBe(START);
  await resize(700);
  await expect.poll(() => stage.clientWidth).toBeLessThan(560);
  await settled();
  await expect.poll(() => stage.querySelector('[data-unit] svg')!.getBoundingClientRect().width).toBe(stage.clientWidth);
  // At 100% Start keeps its corner at (40, 40) and its 120 by 80, where a refit would shrink it.
  await expect.poll(() => [colorAt(canvas, 53, 53), colorAt(canvas, 150, 110)]).toEqual([START, START]);
});

it('scrolls the canvas column in a short, wide frame, so its controls stay inside the workspace', async () => {
  await page.viewport(1200, 400);
  const view = render(<div style={{ width: 1200, height: 400 }}><Stoat /></div>);
  const find = (selector: string) => view.container.querySelector<HTMLElement>(selector)!;
  const [body, main, pages] = ['.stoat-body', '.stoat-main', '.stoat-pages'].map(find);
  await expect.poll(() => main.scrollHeight).toBeGreaterThan(main.clientHeight);
  expect(main.getBoundingClientRect().bottom).toBeLessThanOrEqual(body.getBoundingClientRect().bottom + 1);
  main.scrollTop = main.scrollHeight;
  expect(pages.getBoundingClientRect().bottom).toBeLessThanOrEqual(main.getBoundingClientRect().bottom + 1);
  expect(main.scrollWidth).toBe(main.clientWidth);
});

it('moves the seam the way it is dragged or arrowed, in either direction of the layout', async () => {
  await page.viewport(1200, 800);
  const app = (dir: 'ltr' | 'rtl') => <div dir={dir} style={{ width: 1200, height: 800 }}><Stoat /></div>;
  const view = render(app('ltr'));
  const seam = view.getByRole('separator', { name: 'Resize panels' });
  const left = () => seam.getBoundingClientRect().left;
  const pointer = (on: EventTarget, type: string, clientX: number) => fireEvent(on as Element, new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX, clientY: seam.getBoundingClientRect().top + 50,
  }));
  for (const dir of ['ltr', 'rtl'] as const) {
    view.rerender(app(dir));
    await expect.poll(() => view.getByRole('complementary', { name: 'Sidebar' }).getBoundingClientRect().left < left())
      .toBe(dir === 'rtl');
    const from = left();
    await new Promise((done) => setTimeout(done, 50));
    fireEvent.keyDown(seam, { key: 'ArrowRight' });
    await expect.poll(left).toBeCloseTo(from + 1, 1);
    fireEvent.keyDown(seam, { key: 'ArrowLeft' });
    await expect.poll(left).toBeCloseTo(from, 1);
    pointer(seam, 'pointerdown', from + 1);
    pointer(document, 'pointermove', from + 16);
    pointer(document, 'pointerup', from + 16);
    await expect.poll(left).toBeCloseTo(from + 15, 1);
  }
});
