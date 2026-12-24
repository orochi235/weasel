import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

afterEach(cleanup);

/** The color the canvas painted at a CSS-pixel point, as its red, green, and blue. */
function colorAt(canvas: HTMLCanvasElement, x: number, y: number): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  return pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr)).slice(0, 3).join();
}

/** Stoat once its canvas has mounted, with a way to press on the canvas and to read the gesture log. */
async function mounted() {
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
  await expect.poll(() => reason('Delete')).toBe('selection-required');
  const rect = canvas.getBoundingClientRect();
  /** A mouse event at a CSS-pixel point on the canvas, with the primary button. */
  const pointer = (type: string, x: number, y: number, init: PointerEventInit = {}) => canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + x, clientY: rect.top + y, ...init,
  }));
  const click = (x: number, y: number, init: PointerEventInit = {}) => {
    pointer('pointerdown', x, y, init);
    pointer('pointerup', x, y, init);
  };
  const list = view.getByRole('list', { name: 'Gestures' });
  /** The log's routes, newest first. */
  const routes = () => within(list).queryAllByRole('listitem').map((li) => li.textContent);
  /** The routes of the rows the typed route marks. */
  const marked = () => within(list).queryAllByRole('listitem').filter((li) => li.hasAttribute('data-match')).map((li) => li.textContent);
  const field = view.getByLabelText('Match route');
  const meaning = view.getByRole('status', { name: 'Route meaning' });
  return { canvas, pointer, click, routes, marked, field, meaning };
}

it('logs a press, then the click it became', async () => {
  const { click, routes } = await mounted();
  click(20, 300);
  await expect.poll(routes).toEqual(['[*:*] click', '[*:*] pointerDown']);
});

it('logs a press that travels as a drag, with no click', async () => {
  const { pointer, routes } = await mounted();
  pointer('pointerdown', 20, 300);
  for (let x = 22; x <= 40; x += 2) pointer('pointermove', x, 300);
  pointer('pointerup', 40, 300);
  await expect.poll(routes).toEqual(['[*:*] drag', '[*:*] pointerDown']);
});

it('counts repeated wheel turns on one row, and writes held modifiers into the route', async () => {
  const { canvas, click, routes } = await mounted();
  const rect = canvas.getBoundingClientRect();
  const wheel = () => canvas.dispatchEvent(new WheelEvent('wheel', {
    bubbles: true, cancelable: true, deltaY: 100, clientX: rect.left + 20, clientY: rect.top + 300,
  }));
  wheel();
  wheel();
  await expect.poll(routes).toEqual(['[*:*] wheel(down) ×2']);
  click(200, 300, { shiftKey: true });
  await expect.poll(routes).toEqual(['[*:*] click +shift', '[*:*] pointerDown +shift', '[*:*] wheel(down) ×2']);
});

it('marks the rows a typed route matches, holding modifiers strictly', async () => {
  const { click, routes, marked, field, meaning } = await mounted();
  click(20, 300);
  click(200, 300, { shiftKey: true });
  await expect.poll(() => routes().length).toBe(4);

  fireEvent.change(field, { target: { value: '[*:*] click' } });
  expect(marked()).toEqual(['[*:*] click']);
  fireEvent.change(field, { target: { value: '[*:*] click ?shift' } });
  expect(marked()).toEqual(['[*:*] click +shift', '[*:*] click']);

  fireEvent.change(field, { target: { value: 'click' } });
  expect(marked()).toEqual([]);
  expect(meaning.textContent).toContain('phase brackets required');
});

it('fits the whole page in a narrow frame, beside the panels', async () => {
  await page.viewport(600, 700);
  const view = render(<div style={{ height: 700 }}><Stoat /></div>);
  const stage = view.container.querySelector<HTMLElement>('.stoat-stage')!;
  const canvas = stage.querySelector('canvas')!;
  // The seam at its left end asks for the widest sidebar.
  fireEvent.keyDown(view.getByRole('separator', { name: 'Resize panels' }), { key: 'End' });
  await expect.poll(() => canvas.getBoundingClientRect().width).toBe(stage.clientWidth);
  expect(stage.clientWidth).toBeLessThan(560);
  expect(view.getByRole('complementary', { name: 'Panels' }).getBoundingClientRect().right).toBeLessThanOrEqual(600);

  // Just inside each of the page's corners the canvas shows the page, and in its margin it shows nothing.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width, height } = canvas.getBoundingClientRect();
  const scale = (width - 32) / 600;
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => (
    { x: width / 2 + x * (300 * scale - 4), y: height / 2 + y * (150 * scale - 4) })));
  const onPage = () => corners.map(({ x, y }) => colorAt(canvas, x, y) !== colorAt(canvas, 4, height / 2));
  await expect.poll(onPage).toEqual([true, true, true, true]);
});

it('keeps the log and the panels in reach in a short frame', async () => {
  await page.viewport(900, 300);
  const view = render(<div style={{ height: 300 }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const main = view.container.querySelector<HTMLElement>('.stoat-main')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  const log = view.getByRole('list', { name: 'Gestures' });
  const canvas = view.container.querySelector('canvas')!;
  for (let i = 0; i < 12; i++) fireEvent.keyDown(canvas, { key: String(i % 10), code: `Digit${i % 10}` });
  await expect.poll(() => log.querySelectorAll('li').length).toBe(12);
  expect(log.clientHeight).toBeGreaterThanOrEqual(96);
  expect(log.scrollHeight).toBeGreaterThan(log.clientHeight);
  expect(panels.getBoundingClientRect().height).toBe(main.getBoundingClientRect().height);
  app.scrollTop = app.scrollHeight;
  expect(log.getBoundingClientRect().bottom).toBeLessThanOrEqual(app.getBoundingClientRect().bottom);
});

it('scrolls to the panels under the canvas in a very narrow frame', async () => {
  await page.viewport(340, 500);
  const view = render(<div style={{ width: 340, height: 500 }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  await expect.poll(() => panels.getBoundingClientRect().height).toBeGreaterThan(100);
  app.scrollTop = app.scrollHeight;
  expect(panels.getBoundingClientRect().bottom).toBeLessThanOrEqual(app.getBoundingClientRect().bottom);
  expect(view.getByRole('list', { name: 'Gestures' }).clientHeight).toBeGreaterThanOrEqual(96);
});

it('gives the stage nothing to scroll when the caption is panned past its edge', async () => {
  const { canvas } = await mounted();
  const stage = canvas.closest<HTMLElement>('.stoat-stage')!;
  const caption = stage.querySelector<HTMLElement>('.stoat-page-caption')!;
  caption.style.setProperty('--at-x', '540px');
  expect(caption.getBoundingClientRect().right).toBeGreaterThan(stage.getBoundingClientRect().right);
  stage.scrollLeft = 100;
  expect(stage.scrollLeft).toBe(0);
});
