import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

// The browser's own download and file picker can't be driven from a test: Save hands its file here, and Open gets it back.
const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => (disk.file ? new File([disk.file], 'stoat.json') : null),
}));

afterEach(() => {
  cleanup();
  disk.file = null;
});

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, x: number, y: number): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Stoat at 100%, where a world unit is a CSS pixel, once the canvas has registered its actions. */
async function atHome() {
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  /** Why a button is disabled, or `null` for one that is not. The kit leaves a button that has a reason focusable,
   *  marked `aria-disabled` and described by the reason, so its tooltip can say why. */
  const reason = (name: string) => {
    const b = button(name) as HTMLButtonElement;
    if (b.disabled) return '';
    return b.getAttribute('aria-disabled') === 'true' ? b.getAttribute('aria-description') : null;
  };
  fireEvent.click(button('100%'));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#9ecae1');
  await expect.poll(() => reason('Delete')).toBe('selection-required');
  const list = view.getByRole('listbox', { name: 'Boxes' });
  const row = (name: string) => within(list).getByRole('option', { name });
  const status = view.getByRole('status', { name: 'File status' });
  const lastStep = () => view.getByRole('status', { name: 'Last step' }).textContent;
  // The kit's select is a button named for its value and its label ("20 Grid"); its list opens in a layer over
  // the page, outside the app's own element.
  const grid = {
    shows: (spacing: string) => view.queryByRole('button', { name: `${spacing} Grid` }) !== null,
    choose: (spacing: string) => {
      fireEvent.click(view.getByRole('button', { name: /Grid$/ }));
      fireEvent.click(within(document.body).getByRole('option', { name: spacing }));
    },
  };
  return { canvas, button, row, status, lastStep, grid };
}

it('reopens a saved file with the history it was saved with', async () => {
  const { canvas, button, row, status, lastStep } = await atHome();
  fireEvent.click(row('Start'));
  fireEvent.click(button('Paint'));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#ffeda0');
  fireEvent.click(button('Save'));
  expect(disk.file).not.toBeNull();

  // Undone after saving: Open brings the painted box back.
  fireEvent.click(button('Undo'));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#9ecae1');
  expect(lastStep()).toMatch(/undo/i);
  fireEvent.click(button('Open'));
  await expect.poll(() => status.textContent).toBe('Opened stoat.json, history restored');
  expect(lastStep()).toBe('Last step: none');
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#ffeda0');

  // Loading cleared the history, so this undo steps the restored one.
  fireEvent.click(button('Undo'));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#9ecae1');
});

it('carries the grid spacing in the document', async () => {
  const { button, status, grid } = await atHome();
  expect(grid.shows('20')).toBe(true);
  grid.choose('50');
  expect(grid.shows('50')).toBe(true);
  fireEvent.click(button('Save'));

  grid.choose('10');
  expect(grid.shows('10')).toBe(true);
  fireEvent.click(button('Open'));
  await expect.poll(() => status.textContent).toBe('Opened stoat.json, history restored');
  expect(grid.shows('50')).toBe(true);
});

it('keeps the panels in a narrow frame, and fits the whole page beside them', async () => {
  await page.viewport(600, 700);
  const view = render(<div style={{ height: 700 }}><Stoat /></div>);
  const stage = view.container.querySelector<HTMLElement>('.stoat-stage')!;
  const canvas = stage.querySelector('canvas')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  await expect.poll(() => canvas.getBoundingClientRect().width).toBe(stage.clientWidth);
  expect(stage.clientWidth).toBeLessThan(560);
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(600);

  // Just inside each of the page's corners the canvas shows the page, and in its margin it shows nothing.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width, height } = canvas.getBoundingClientRect();
  const scale = (width - 32) / 600;
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => (
    { x: width / 2 + x * (300 * scale - 4), y: height / 2 + y * (150 * scale - 4) })));
  const onPage = () => corners.map(({ x, y }) => colorAt(canvas, x, y) !== colorAt(canvas, 4, height / 2));
  await expect.poll(onPage).toEqual([true, true, true, true]);
});

it('leaves the least canvas beside the panels in a 220px frame', async () => {
  await page.viewport(220, 700);
  const view = render(<div style={{ width: 220, height: 700 }}><Stoat /></div>);
  const body = view.container.querySelector<HTMLElement>('.stoat-body')!;
  const stage = view.container.querySelector<HTMLElement>('.stoat-stage')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  await expect.poll(() => body.clientWidth).toBeGreaterThan(0);
  await expect.poll(() => stage.clientWidth).toBeGreaterThanOrEqual(160);
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(body.getBoundingClientRect().right);
});
