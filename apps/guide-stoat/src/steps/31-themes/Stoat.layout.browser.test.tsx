import { fireEvent, render, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { colorAt, eachOnCleanPage } from './Stoat.fixture';
import { Stoat } from './Stoat';

eachOnCleanPage(page);

// The browser's file picker can't be driven from a test: Open gets the file here.
const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  pickFile: async () => (disk.file ? new File([disk.file], 'stoat.json') : null),
}));

const WIDTH_RECORD = 'stoat.prefs.panels.width';

/** Stoat in a frame of its own, once its canvas has the size its stage gives it. */
async function inFrame(width: number) {
  await page.viewport(width, 800);
  const view = render(<div style={{ width, height: 800 }}><Stoat /></div>);
  const find = (selector: string) => view.container.querySelector<HTMLElement>(selector)!;
  const [app, body, stage, seam, panels] = ['.stoat', '.stoat-body', '.stoat-stage', '.stoat-seam', '.stoat-side'].map(find);
  const canvas = stage.querySelector('canvas')!;
  const settled = async () => {
    await expect.poll(() => canvas.getBoundingClientRect().width).toBe(stage.clientWidth);
    // The canvas learns its new size from a resize observer, a frame after layout; Fit page fits the size it knows.
    await expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  };
  await settled();
  return { view, app, body, stage, seam, panels, canvas, settled };
}

/** Whether the first page is whole in the canvas: paper just inside its left and right edges, and none outside. */
function showsPage(canvas: HTMLCanvasElement): boolean {
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const scale = Math.min((w - 32) / 600, (h - 32) / 300);
  const bare = colorAt(canvas, { x: 4, y: 4 });
  const at = (x: number) => colorAt(canvas, { x: w / 2 + x, y: h / 2 + 150 * scale - 4 });
  return at(-300 * scale - 4) === bare && at(-300 * scale + 4) !== bare && at(300 * scale - 4) !== bare;
}

it.each([1024, 832, 768, 420])('keeps the widest sidebar inside a %ipx frame, and shows the whole page beside it', async (width) => {
  const { view, app, seam, panels, canvas, settled } = await inFrame(width);
  // The view it opens in, at the size the canvas has.
  await expect.poll(() => showsPage(canvas)).toBe(true);
  fireEvent.keyDown(seam, { key: 'End' });
  await settled();
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(app.getBoundingClientRect().right);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  await expect.poll(() => showsPage(canvas)).toBe(true);
});

it('puts the panels under the canvas in a frame too narrow for both, and scrolls to them', async () => {
  const { body, stage, seam, panels } = await inFrame(400);
  expect(seam.getBoundingClientRect().width).toBe(0);
  expect(panels.getBoundingClientRect().top).toBeGreaterThanOrEqual(stage.getBoundingClientRect().bottom);
  expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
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

  await page.viewport(1280, 800);
  view.container.querySelector<HTMLElement>('div')!.style.width = '1280px';
  await expect.poll(() => seam.getAttribute('aria-valuenow')).toBe('480');
});

it("shows what Open reported in a frame too narrow for the File bar's every cell", async () => {
  disk.file = new Blob(['not a document']);
  const { view } = await inFrame(420);
  // Menus close on a resize, and the viewport's may arrive after the call that asked for it resolved.
  await new Promise((done) => setTimeout(done, 100));
  const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
  fireEvent.pointerDown(bar.getByRole('menuitem', { name: 'File' }));
  fireEvent.click(within(await view.findByRole('menu')).getByRole('menuitem', { name: /^Open/ }));
  // One status line, outside every bar, so none folds it into a closed More menu, inert and hidden.
  const status = view.getByRole('status', { name: 'File status' });
  await expect.poll(() => status.textContent).toMatch(/^Could not open stoat\.json: /);
  expect(status.closest('[inert], [aria-hidden="true"], [role="toolbar"]')).toBeNull();
  const { width, height } = status.getBoundingClientRect();
  expect(width).toBeGreaterThan(0);
  expect(height).toBeGreaterThan(0);
  expect(view.queryByRole('menu')).toBeNull();
});
