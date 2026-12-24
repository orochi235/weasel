import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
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
  const paintColor = view.getByLabelText('Paint color');
  return { canvas, button, reason, row, paintColor };
}

it('refuses until a box is among the operands', async () => {
  const { reason, row } = await atHome();
  expect(reason('Paint')).toBe('selection-required');

  // A group is selected, but Paint fills boxes only.
  fireEvent.click(row('Group (Work, Done)'));
  expect(reason('Paint')).toBe('not-applicable');

  fireEvent.click(row('Start'));
  expect(reason('Paint')).toBeNull();
});

it('paints with the color the app holds at the moment it runs', async () => {
  const { canvas, button, row, paintColor } = await atHome();
  fireEvent.click(row('Start'));
  fireEvent.click(button('Paint'));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#ffeda0');

  // The action was registered once; the dep answers the new color on the next run.
  // The picker reports each color it passes over as `input`, and its closing as a native `change`, which commits.
  fireEvent.input(paintColor, { target: { value: '#bcbddc' } });
  fireEvent(paintColor, new Event('change', { bubbles: true }));
  fireEvent.click(button('Paint'));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#bcbddc');

  // Each run is one undo entry.
  fireEvent.click(button('Undo'));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe('#ffeda0');
});

/** Stoat in a frame of its own size, once its canvas has measured itself. */
async function framed(width: number, height = 560) {
  await page.viewport(1280, 800);
  const view = render(<div style={{ width, height }}><Stoat /></div>);
  const frame = view.container.firstElementChild!.getBoundingClientRect();
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const stage = view.container.querySelector<HTMLElement>('.stoat-stage')!;
  const canvas = stage.querySelector('canvas')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  await expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  return { view, frame, app, stage, canvas, panels };
}

it('keeps the canvas at 560 by 320 beside the panels in the frame the chapter shows it in', async () => {
  const { frame, app, canvas, panels } = await framed(832);
  const { width, height } = canvas.getBoundingClientRect();
  expect([width, height]).toEqual([560, 320]);
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(frame.right);
  expect(app.scrollWidth).toBe(app.clientWidth);
});

it('fits the whole page in the canvas a narrow frame leaves', async () => {
  const { view, frame, stage, canvas, panels } = await framed(500);
  expect(stage.clientWidth).toBeLessThan(300);
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(frame.right);

  // Just inside each of the page's corners the canvas shows the page, and in its margin it shows nothing.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width, height } = canvas.getBoundingClientRect();
  const scale = (width - 32) / 600;
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => (
    { x: width / 2 + x * (300 * scale - 4), y: height / 2 + y * (150 * scale - 4) })));
  const onPage = () => corners.map(({ x, y }) => colorAt(canvas, x, y) !== colorAt(canvas, 4, height / 2));
  await expect.poll(onPage).toEqual([true, true, true, true]);
});

it('puts the panels under the canvas in a frame too narrow for both, and scrolls to each', async () => {
  const { frame, app, stage, panels } = await framed(205);
  expect(stage.clientWidth).toBeGreaterThanOrEqual(160);
  expect(stage.clientHeight).toBe(320);
  expect(panels.getBoundingClientRect().top).toBeGreaterThanOrEqual(stage.getBoundingClientRect().bottom);
  stage.scrollIntoView();
  expect(stage.getBoundingClientRect().top).toBeLessThan(frame.bottom);
  app.scrollTop = app.scrollHeight;
  expect(panels.getBoundingClientRect().bottom).toBeLessThanOrEqual(frame.bottom);
});

it('gives the stage nothing to scroll when the caption is past its edge', async () => {
  const { stage } = await framed(832);
  const caption = stage.querySelector<HTMLElement>('.stoat-page-caption')!;
  caption.style.setProperty('--at-x', '540px');
  expect(caption.getBoundingClientRect().right).toBeGreaterThan(stage.getBoundingClientRect().right);
  stage.scrollLeft = 100;
  expect(stage.scrollLeft).toBe(0);
});

it('moves the seam the way the pointer and the arrows go, in either direction, after a change of direction', async () => {
  const { view, panels } = await framed(1200);
  const root = view.container.firstElementChild as HTMLElement;
  const seam = view.getByRole('separator', { name: 'Resize panels' });
  const middle = () => {
    const { left, width } = seam.getBoundingClientRect();
    return left + width / 2;
  };
  for (const dir of ['ltr', 'rtl', 'ltr']) {
    root.dir = dir;
    // The sidebar's side says the page has turned; the seam follows once the change is heard.
    await expect.poll(() => panels.getBoundingClientRect().left < middle()).toBe(dir === 'rtl');
    await new Promise((resolve) => { requestAnimationFrame(resolve); });
    const from = middle();
    const at = { clientY: seam.getBoundingClientRect().top + 10, button: 0, pointerId: 1 };
    fireEvent.pointerDown(seam, { ...at, clientX: from });
    fireEvent.pointerMove(document, { ...at, clientX: from + 30 });
    fireEvent.pointerUp(document, { ...at, clientX: from + 30 });
    await expect.poll(() => Math.round(middle() - from)).toBe(30);
    fireEvent.keyDown(seam, { key: 'ArrowLeft' });
    await expect.poll(() => Math.round(middle() - from)).toBe(29);
    fireEvent.keyDown(seam, { key: 'ArrowRight' });
    await expect.poll(() => Math.round(middle() - from)).toBe(30);
  }
});
