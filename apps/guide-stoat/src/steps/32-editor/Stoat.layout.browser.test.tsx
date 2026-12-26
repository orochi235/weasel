import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { isApplePlatform } from '@weasel-js/gestures';
import { PAGE_SIZE } from './document';
import { OVERVIEW } from './overview';
import { Stoat } from './Stoat';

const disk = vi.hoisted(() => ({ file: null as File | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  pickFile: async () => disk.file,
}));

const WIDTH_RECORD = 'stoat.prefs.panels.width';
const TOOLBARS_RECORD = 'stoat.prefs.shell.toolbars';
/** What the frame's fit leaves between a page and the canvas's edge, in CSS pixels: its default. */
const FIT_PADDING = 24;

/** Stoat keeps its preferences and its session in the page's `localStorage`, which every test shares. */
function forget() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.')) localStorage.removeItem(key);
}
beforeEach(forget);
afterEach(async () => {
  cleanup();
  disk.file = null;
  // An unmounting Stoat saves its session at once, so the records are removed after it has.
  await new Promise((done) => setTimeout(done, 50));
  forget();
});

/** Stoat in a frame of its own, once its canvas has the size its stage gives it. */
async function inFrame(width: number, height = 900) {
  await page.viewport(width, height);
  const view = render(<div style={{ width, height }}><Stoat /></div>);
  const find = (selector: string) => view.container.querySelector<HTMLElement>(selector)!;
  const [app, body, stage, seam, panels] = ['.stoat', '.stoat-body', '.stoat-stage', '.stoat-seam', '.stoat-side'].map(find);
  const canvas = stage.querySelector('canvas')!;
  // The canvas learns its new size from a resize observer, a frame after layout.
  const settled = () => expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  await settled();
  return { view, app, body, stage, seam, panels, canvas, settled };
}

/** Whether the first page is whole in the canvas: paper just inside its left and right edges, and none left of it. */
function showsPage(canvas: HTMLCanvasElement): boolean {
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const dpr = canvas.width / w;
  const scale = Math.min((w - 2 * FIT_PADDING) / PAGE_SIZE.width, (h - 2 * FIT_PADDING) / PAGE_SIZE.height);
  const at = (x: number, y: number) => pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr)).join();
  const bare = at(4, 4);
  const half = (PAGE_SIZE.width * scale) / 2;
  const row = (x: number) => at(w / 2 + x, h / 2);
  return row(-half - 4) === bare && row(-half + 4) !== bare && row(half - 4) !== bare;
}

it.each([1024, 832, 600, 420])('keeps the widest sidebar inside a %ipx frame, and shows the whole page beside it', async (width) => {
  const { view, app, seam, panels, canvas, settled } = await inFrame(width);
  await expect.poll(() => showsPage(canvas)).toBe(true);
  fireEvent.keyDown(seam, { key: 'End' });
  await settled();
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
  // Stoat hears of the canvas's new size a task after layout, so an early click fits the size before it.
  await expect.poll(() => {
    fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
    return showsPage(canvas);
  }).toBe(true);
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
  await expect.poll(() => seam.getAttribute('aria-valuenow')).toBe(String(OVERVIEW.width));
  expect(panels.clientWidth).toBeGreaterThanOrEqual(OVERVIEW.width);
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

it('keeps the stage out of a bottom toolbar in a short frame, and scrolls the workspace to the canvas', async () => {
  const toolbars = { docks: { top: [['view', 'edit', 'history']], bottom: [['file']] }, floating: {} };
  localStorage.setItem(TOOLBARS_RECORD, JSON.stringify({ $at: 0, value: toolbars }));
  const { view, body, stage } = await inFrame(1200, 420);
  const dock = view.container.querySelector<HTMLElement>('[data-dock-edge="bottom"]')!;
  await expect.poll(() => dock.getBoundingClientRect().height).toBeGreaterThan(0);
  // What of the stage is painted: the part inside the workspace, which clips it.
  const shown = () => Math.min(stage.getBoundingClientRect().bottom, body.getBoundingClientRect().bottom);
  expect(shown()).toBeLessThanOrEqual(dock.getBoundingClientRect().top + 1);
  expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
  body.scrollTop = body.scrollHeight;
  expect(stage.getBoundingClientRect().bottom).toBeLessThanOrEqual(body.getBoundingClientRect().bottom + 1);
});

it("shows what an Open reported while the File toolbar's end is folded into More", async () => {
  const { view } = await inFrame(420);
  disk.file = new File(['not json'], 'broken.json');
  const mod = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };
  for (const type of ['keydown', 'keyup']) {
    document.body.dispatchEvent(new KeyboardEvent(type, { key: 'o', code: 'KeyO', ...mod, bubbles: true, cancelable: true }));
  }
  const status = view.getByLabelText('File status');
  await expect.poll(() => status.textContent).toMatch(/^Could not open broken\.json/);
  expect(status.closest('[aria-hidden="true"], [inert]')).toBeNull();
  expect(status.getBoundingClientRect().height).toBeGreaterThan(0);
});
