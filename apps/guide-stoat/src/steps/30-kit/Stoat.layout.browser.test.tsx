import { fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { colorAt, eachOnCleanPage } from './Stoat.fixture';
import { Stoat } from './Stoat';

eachOnCleanPage(page);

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
  const { view, app, body, stage, seam, panels, canvas, settled } = await inFrame(width);
  // The view it opens in, at the size the canvas has.
  await expect.poll(() => showsPage(canvas)).toBe(true);
  fireEvent.keyDown(seam, { key: 'End' });
  await settled();
  // Beside the panels, the canvas keeps the least width it was promised, the seam's border counted.
  if (!body.hasAttribute('data-stacked')) expect(stage.getBoundingClientRect().width).toBeGreaterThanOrEqual(160);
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

it('narrows the overview to a stacked sidebar narrower than it, with nothing to scroll sideways', async () => {
  const { view, body, panels } = await inFrame(240);
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  await expect.poll(() => overview.getBoundingClientRect().width).toBeLessThan(240);
  const inner = panels.getBoundingClientRect().left + panels.clientLeft + panels.clientWidth;
  expect(overview.getBoundingClientRect().right).toBeLessThanOrEqual(inner + 0.5);
  expect(body.scrollWidth).toBe(body.clientWidth);
  expect(panels.scrollWidth).toBe(panels.clientWidth);
});
