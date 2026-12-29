import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt, readCanvas } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

const WIDTH_RECORD = 'stoat.prefs.panels.width';
/** The paper's color, as `pixelAt` reads it. */
const PAPER = '255,255,255,255';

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
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  const settled = async () => {
    await expect.poll(() => canvas.getBoundingClientRect().width).toBe(stage.clientWidth);
    // The canvas learns its new size from a resize observer, a frame after layout; Fit page fits the size it knows.
    await expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  };
  await settled();
  return { view, app, stage, canvas, seam, panels, overview, settled };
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

it('opens on the whole first page at the size the canvas settles at, in a frame that stacks the panels', async () => {
  const { canvas, seam } = await inFrame(380);
  expect(seam).toBeNull();
  await expect.poll(() => showsPage(canvas)).toBe(true);
});

it('fits the page at the size a frame narrowed just before Fit page leaves the canvas', async () => {
  const { view, canvas, settled } = await inFrame(1024);
  const frame = view.container.firstElementChild as HTMLElement;
  frame.style.width = '700px';
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  await settled();
  await expect.poll(() => showsPage(canvas)).toBe(true);
});

it.each([1024, 832, 420])('keeps the widest sidebar inside a %ipx frame, and fits the whole page beside it', async (width) => {
  const { view, app, canvas, seam, panels, settled } = await inFrame(width);
  if (seam) fireEvent.keyDown(seam, { key: 'End' });
  await settled();
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(panels.scrollWidth).toBe(panels.clientWidth);

  // The first page's paper spans a row from its left edge to its right, and a column from its top to its bottom:
  // world y 165 runs between the backdrop and the lane, and world x 590 right of both.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 32) / 600, (h - 32) / 300);
  const at = (world: { x: number; y: number }) => ({ x: w / 2 + (world.x - 300) * scale, y: h / 2 + (world.y - 150) * scale });
  const dpr = canvas.width / w;
  /** The first and last of `length` pixels that are paper, `color` giving each one's. */
  const span = (length: number, color: (i: number) => string) => {
    const paper = Array.from({ length: Math.floor(length) }, (_, i) => i).filter((i) => color(i) === PAPER);
    return paper.length > 0 ? [paper[0]!, paper.at(-1)!] : [];
  };
  const row = at({ x: 0, y: 165 }).y;
  const column = at({ x: 590, y: 0 }).x;
  const spans = () => {
    // Each line is read once: a read waits for the GPU, long where it is drawn in software.
    const across = readCanvas(canvas, 0, Math.round(row * dpr), canvas.width, 1);
    const down = readCanvas(canvas, Math.round(column * dpr), 0, 1, canvas.height);
    const pixel = (line: Uint8Array, i: number) => line.subarray(i * 4, i * 4 + 4).join();
    return {
      // Stopped halfway across the 40-unit gap to the second page, which a narrow canvas shows beside the first.
      across: span(Math.min(w, at({ x: 620, y: 0 }).x), (x) => pixel(across, Math.round(x * dpr))),
      // The bottom row comes first.
      down: span(h, (y) => pixel(down, canvas.height - 1 - Math.round(y * dpr))),
    };
  };
  const near = (a: number, b: number) => Math.abs(a - b) <= 2;
  await expect.poll(() => {
    const { across, down } = spans();
    return across.length === 2 && down.length === 2
      && near(across[0], at({ x: 0, y: 0 }).x) && near(across[1], at({ x: 600, y: 0 }).x)
      && near(down[0], at({ x: 0, y: 0 }).y) && near(down[1], at({ x: 0, y: 300 }).y);
  }).toBe(true);
});

it.each([200, 480])('holds a stored width of %ipx to the overview and the frame, and keeps the preference', async (stored) => {
  const record = JSON.stringify({ $at: 0, value: stored });
  localStorage.setItem(WIDTH_RECORD, record);
  const { view, panels, overview } = await inFrame(600);
  // The overview fits inside the sidebar at any width it shows, so the sidebar never scrolls sideways.
  const right = () => overview.getBoundingClientRect().right;
  await expect.poll(right).toBeLessThanOrEqual(panels.getBoundingClientRect().right);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
  if (stored === 480) await expect.poll(() => panels.clientWidth).toBeLessThan(480);
  expect(localStorage.getItem(WIDTH_RECORD)).toBe(record);

  await page.viewport(1280, 800);
  view.container.querySelector<HTMLElement>('div')!.style.width = '1280px';
  if (stored === 480) await expect.poll(() => panels.clientWidth).toBe(480);
  expect(localStorage.getItem(WIDTH_RECORD)).toBe(record);
});

it.each([700, 420])('keeps the dispatch log and the panels in reach in a short frame %ipx wide', async (width) => {
  const { view, app, stage, seam, panels } = await inFrame(width, 300);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  // A full log: more records than fit its least height.
  const canvas = stage.querySelector('canvas')!;
  const { left, top } = canvas.getBoundingClientRect();
  for (let i = 0; i < 5; i++) {
    const at = { button: 0, pointerId: 1, isPrimary: true, clientX: left + 4, clientY: top + 4 };
    fireEvent.pointerDown(canvas, { ...at, buttons: 1 });
    fireEvent.pointerUp(canvas, at);
  }
  await expect.poll(() => log.children.length).toBeGreaterThan(1);
  expect(stage.clientHeight).toBe(320);
  expect(log.clientHeight).toBeGreaterThanOrEqual(96);
  expect(log.scrollHeight).toBeGreaterThan(log.clientHeight);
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

it.each([560, 160])('keeps the open keymap and the last operation clear of each other on a %ipx stage', async (width) => {
  const { view, stage, canvas } = await inFrame(1280);
  const key = (k: string) => {
    for (const type of ['keydown', 'keyup']) {
      const code = `Key${k.toUpperCase()}`;
      window.dispatchEvent(new KeyboardEvent(type, { key: k, code, bubbles: true, cancelable: true }));
    }
  };
  const rect = canvas.getBoundingClientRect();
  const pointer = (type: string, x: number, y: number) => canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + x, clientY: rect.top + y,
  }));
  // R is the box tool's key; a drag on the page draws a box, which makes the draw the last operation.
  key('r');
  await expect.poll(() => view.getByRole('button', { name: 'Box' }).getAttribute('aria-current')).toBe('true');
  pointer('pointerdown', 200, 120);
  for (let i = 1; i <= 10; i++) pointer('pointermove', 200 + 8 * i, 120 + 5 * i);
  pointer('pointerup', 280, 170);
  await expect.poll(() => view.container.querySelector('.stoat-last-operation')).not.toBeNull();
  const panel = view.container.querySelector<HTMLElement>('.stoat-last-operation')!;
  // A opens the Arrange keymap, whose keys the canvas lists along its bottom edge.
  key('a');
  const keymap = view.container.querySelector<HTMLElement>('.stoat-keymap')!;
  await expect.poll(() => keymap.textContent).toContain('Arrange');
  stage.style.flex = 'none';
  stage.style.width = `${width}px`;
  const apart = () => {
    const a = keymap.getBoundingClientRect();
    const b = panel.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    const inside = (r: DOMRect) => r.left >= s.left - 0.5 && r.right <= s.right + 0.5 && r.bottom <= s.bottom + 0.5;
    const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return !overlap && inside(a) && inside(b);
  };
  await expect.poll(apart).toBe(true);
});
